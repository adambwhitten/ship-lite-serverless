/**
 * ContextPanel — a project's private outside context: client meetings (Wispr
 * Flow or transcript files), pasted emails and notes, links, screenshots and
 * documents. Items live in `.shiplite/context/` and are never committed; the
 * agent reads them via the `shiplite-context` skill and the bridge's
 * `context_*` tools. Screenshots and PDFs get a written summary from the
 * project's own agent so they're searchable and usable in the brief.
 *
 * @module components/context/ContextPanel
 */

import { startAgentWithPrompt } from '../../lib/agentRequests';
import { KIT_PROMPTS } from '../../lib/projectKit';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import { ModalFrame } from '../primitives/ModalFrame';
import { Button } from '../primitives/Button';
import { IconButton } from '../primitives/IconButton';
import { MenuButton } from '../primitives/MenuButton';
import { Dropdown, DropdownDivider, DropdownItem } from '../primitives/Dropdown';
import { SegmentedControl } from '../primitives/SegmentedControl';
import { Spinner } from '../primitives/Spinner';
import {
  AddIcon,
  ArrowLeftIcon,
  CheckIcon,
  CommentIcon,
  ElementLinkIcon,
  FileIcon,
  FileTextIcon,
  FolderOpenIcon,
  ImageIcon,
  PasteIcon,
  SearchIcon,
  TrashIcon,
} from '@/components/icons';
import { useCommands } from '../../commands/useCommands';
import { useModal } from '../../contexts/ModalContext';
import { useOptionalToast } from '../../contexts/ToastContext';
import { asCommandError, formatCommandError } from '../../lib/errors';
import { openInFinder } from '../../lib/ide';
import {
  ACCEPTED_FILES,
  BRIEF_FILE,
  CONTEXT_DIR,
  addContextFile,
  addContextNote,
  catchUpPrompt,
  contextFileUrl,
  deleteProjectContext,
  fileToBase64,
  importWisprMeetings,
  listProjectContext,
  listWisprMeetings,
  readContextItem,
  summarizeContextItem,
  wisprDate,
  type ContextItem,
  type ContextKind,
  type WisprMeetingList,
} from '../../lib/context';

interface ContextPanelProps {
  projectPath: string;
  /** Paste a prompt into the active agent; false when no agent is running. */
  onSendToAgent: (prompt: string) => unknown;
  /** Fired after the item list changes (rail count, etc.). */
  onChanged?: (count: number) => void;
}

type Filter = 'all' | ContextKind;
type View =
  | { name: 'items' }
  | { name: 'wispr' }
  | { name: 'compose' }
  | { name: 'detail'; file: string };

const KIND_LABEL: Record<ContextKind, string> = {
  meeting: 'Meetings',
  note: 'Notes',
  image: 'Images',
  file: 'Files',
  link: 'Links',
};

const KIND_ICON: Record<ContextKind, (size: number) => ReactNode> = {
  meeting: (size) => <CommentIcon size={size} />,
  note: (size) => <FileTextIcon size={size} />,
  image: (size) => <ImageIcon size={size} />,
  file: (size) => <FileIcon size={size} />,
  link: (size) => <ElementLinkIcon size={size} />,
};

function formatDuration(ms: number | null): string | null {
  if (!ms || ms <= 0) return null;
  const minutes = Math.max(1, Math.round(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

/** "Ann, Bo +3" — enough to recognise a meeting without a wall of names. */
function people(names: string[], max = 2): string {
  const clean = names.filter((n) => !/notetaker/i.test(n));
  if (clean.length <= max) return clean.join(', ');
  return `${clean.slice(0, max).join(', ')} +${clean.length - max}`;
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  }).format(date);
}

/** The brief's real entries (bullets), skipping the empty template. */
function briefHighlights(markdown: string, max = 4): string[] {
  return markdown
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[-*] /.test(l))
    .map((l) => l.replace(/^[-*] (\[[ x]\] )?/, '').replace(/\s*\(from: [^)]*\)\s*$/, ''))
    .slice(0, max);
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

export function ContextPanel({ projectPath, onSendToAgent, onChanged }: ContextPanelProps) {
  const { isOpen, open, close } = useModal('contextPanel');
  const { showToast } = useOptionalToast();
  const [items, setItems] = useState<ContextItem[] | null>(null);
  const [brief, setBrief] = useState('');
  const [view, setView] = useState<View>({ name: 'items' });
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [summarizing, setSummarizing] = useState<Set<string>>(new Set());
  const fileInput = useRef<HTMLInputElement>(null);

  const fail = useCallback(
    (prefix: string, error: unknown) =>
      showToast(`${prefix}: ${formatCommandError(asCommandError(error))}`, 'error'),
    [showToast]
  );

  const refresh = useCallback(async () => {
    try {
      const [next, briefText] = await Promise.all([
        listProjectContext(projectPath),
        readContextItem(projectPath, BRIEF_FILE).catch(() => ''),
      ]);
      setItems(next ?? []);
      setBrief(briefText ?? '');
      onChanged?.((next ?? []).length);
    } catch (error) {
      fail("Couldn't load context", error);
      setItems([]);
    }
  }, [projectPath, onChanged, fail]);

  useEffect(() => {
    if (isOpen) void refresh();
    else setView({ name: 'items' });
  }, [isOpen, refresh]);

  const summarize = useCallback(
    async (file: string) => {
      setSummarizing((prev) => new Set(prev).add(file));
      try {
        await summarizeContextItem(projectPath, file);
      } catch (error) {
        fail("Couldn't summarize", error);
      } finally {
        setSummarizing((prev) => {
          const next = new Set(prev);
          next.delete(file);
          return next;
        });
        void refresh();
      }
    },
    [projectPath, fail, refresh]
  );

  /** Add after any import; images/PDFs go on to get their summary. */
  const afterAdd = useCallback(
    async (added: ContextItem[], label?: string) => {
      await refresh();
      if (added.length > 0) {
        showToast(
          label ?? `Added ${added.length} item${added.length === 1 ? '' : 's'} to context`,
          'success'
        );
      }
      for (const item of added) {
        if (item.summaryState === 'pending') void summarize(item.file);
      }
    },
    [refresh, showToast, summarize]
  );

  const addFiles = useCallback(
    async (files: File[]) => {
      const accepted = files.filter((f) => ACCEPTED_FILES.test(f.name));
      if (accepted.length < files.length) {
        showToast('Some files were skipped — add text, transcripts, images or PDFs.', 'info');
      }
      if (accepted.length === 0) return;
      setBusy(true);
      const added: ContextItem[] = [];
      try {
        for (const file of accepted) {
          added.push(await addContextFile(projectPath, file.name, await fileToBase64(file)));
        }
      } catch (error) {
        fail("Couldn't add file", error);
      } finally {
        setBusy(false);
      }
      await afterAdd(added);
    },
    [projectPath, showToast, fail, afterAdd]
  );

  const addText = useCallback(
    async (text: string, title?: string) => {
      if (!text.trim()) return;
      setBusy(true);
      try {
        const item = await addContextNote(projectPath, text, title);
        await afterAdd([item], `Added “${item.title}”`);
        setView({ name: 'items' });
      } catch (error) {
        fail("Couldn't add note", error);
      } finally {
        setBusy(false);
      }
    },
    [projectPath, fail, afterAdd]
  );

  // ⌘V anywhere in the panel (outside a text field): a pasted screenshot or
  // text becomes an item.
  useEffect(() => {
    if (!isOpen || view.name !== 'items') return;
    const onPaste = (event: ClipboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const data = event.clipboardData;
      if (!data) return;
      const files = Array.from(data.files);
      if (files.length > 0) {
        event.preventDefault();
        const named = files.map((f, i) =>
          f.name && f.name !== 'image.png'
            ? f
            : new File([f], `Pasted screenshot${files.length > 1 ? ` ${i + 1}` : ''}.png`, {
                type: f.type,
              })
        );
        void addFiles(named);
        return;
      }
      const text = data.getData('text/plain');
      if (text.trim()) {
        event.preventDefault();
        void addText(text);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isOpen, view.name, addFiles, addText]);

  useCommands(
    () => [
      {
        id: 'context.open',
        title: 'Context…',
        icon: <PasteIcon size={14} />,
        category: 'action' as const,
        when: 'project' as const,
        keywords: [
          'meeting',
          'transcript',
          'wispr',
          'email',
          'screenshot',
          'notes',
          'client',
          'brief',
          'feedback',
        ],
        run: open,
      },
      {
        id: 'context.addClipboard',
        title: 'Add clipboard to context',
        icon: <PasteIcon size={14} />,
        category: 'action' as const,
        when: 'project' as const,
        keywords: ['paste', 'email', 'screenshot', 'note'],
        run: async () => {
          try {
            const text = await navigator.clipboard.readText();
            if (!text.trim()) {
              open();
              showToast(
                'Clipboard has no text — press ⌘V in the Context panel for images.',
                'info'
              );
              return;
            }
            await addText(text);
          } catch (error) {
            fail("Couldn't read the clipboard", error);
          }
        },
      },
      {
        id: 'context.importWispr',
        title: 'Import meetings from Wispr Flow…',
        icon: <CommentIcon size={14} />,
        category: 'action' as const,
        when: 'project' as const,
        keywords: ['meeting', 'wispr', 'transcript', 'context'],
        run: () => {
          open();
          setView({ name: 'wispr' });
        },
      },
    ],
    [open, addText, fail, showToast]
  );

  const catchUp = (files: string[]) => {
    if (files.length === 0) return;
    const sent = onSendToAgent(catchUpPrompt(files));
    if (sent === false) {
      showToast('Start an agent first, then catch up.', 'error');
      return;
    }
    close();
  };

  const remove = async (item: ContextItem) => {
    try {
      await deleteProjectContext(projectPath, item.file);
      if (view.name === 'detail') setView({ name: 'items' });
      await refresh();
    } catch (error) {
      fail("Couldn't remove", error);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  };

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: 0, meeting: 0, note: 0, image: 0, file: 0, link: 0 };
    for (const item of items ?? []) {
      c.all += 1;
      c[item.kind] = (c[item.kind] ?? 0) + 1;
    }
    return c;
  }, [items]);

  const shown = useMemo(
    () => (items ?? []).filter((i) => filter === 'all' || i.kind === filter),
    [items, filter]
  );

  const title =
    view.name === 'wispr'
      ? 'Add from Wispr Flow'
      : view.name === 'compose'
        ? 'Add text'
        : view.name === 'detail'
          ? view.file === BRIEF_FILE
            ? 'What we know'
            : ((items ?? []).find((i) => i.file === view.file)?.title ?? 'Context')
          : 'Context';

  const contextPath = `${projectPath}/${CONTEXT_DIR}`;

  return (
    <ModalFrame isOpen={isOpen} onClose={close} title={title} className="context-modal">
      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        accept=".md,.markdown,.txt,.eml,.vtt,.srt,.png,.jpg,.jpeg,.gif,.webp,.heic,.pdf"
        onChange={(e) => {
          void addFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      {view.name === 'wispr' ? (
        <WisprPicker
          projectPath={projectPath}
          onBack={() => setView({ name: 'items' })}
          onImported={async (imported) => {
            setView({ name: 'items' });
            await afterAdd(
              imported,
              `Added ${imported.length} meeting${imported.length === 1 ? '' : 's'}`
            );
          }}
          onCatchUp={catchUp}
          onError={fail}
        />
      ) : view.name === 'compose' ? (
        <Composer
          busy={busy}
          onBack={() => setView({ name: 'items' })}
          onSave={(text, noteTitle) => void addText(text, noteTitle)}
        />
      ) : view.name === 'detail' ? (
        <Detail
          projectPath={projectPath}
          contextPath={contextPath}
          file={view.file}
          item={(items ?? []).find((i) => i.file === view.file)}
          summarizing={summarizing.has(view.file)}
          onBack={() => setView({ name: 'items' })}
          onCatchUp={catchUp}
          onSummarize={(file) => void summarize(file)}
          onRemove={(item) => void remove(item)}
        />
      ) : (
        <div
          className={`context-body${dragging ? ' is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <div className="context-toolbar">
            <p className="context-hint">
              Everything about this project that isn’t in the code. Private — saved in{' '}
              <code>{CONTEXT_DIR}</code>, never committed.
            </p>
            <Dropdown
              align="right"
              trigger={(p) => (
                <MenuButton
                  variant="primary"
                  leftIcon={<AddIcon size={14} />}
                  expanded={p['aria-expanded']}
                  {...p}
                >
                  Add
                </MenuButton>
              )}
            >
              <DropdownItem
                icon={<CommentIcon size={14} />}
                onSelect={() => setView({ name: 'wispr' })}
              >
                Meeting from Wispr Flow…
              </DropdownItem>
              <DropdownItem
                icon={<PasteIcon size={14} />}
                onSelect={() => setView({ name: 'compose' })}
              >
                Paste text or a link…
              </DropdownItem>
              <DropdownItem
                icon={<ImageIcon size={14} />}
                onSelect={() => fileInput.current?.click()}
              >
                Screenshot or file…
              </DropdownItem>
              <DropdownDivider />
              <div className="context-menu-hint">Or press ⌘V, or drop files here</div>
            </Dropdown>
          </div>

          <BriefCard
            brief={brief}
            hasItems={(items ?? []).length > 0}
            onOpen={() => setView({ name: 'detail', file: BRIEF_FILE })}
            onCatchUpAll={() => catchUp((items ?? []).map((i) => i.file))}
          />

          {items !== null && items.length > 0 && (
            <div className="context-filters">
              <SegmentedControl<Filter>
                aria-label="Filter context"
                value={filter}
                onValueChange={setFilter}
                options={(['all', 'meeting', 'note', 'image', 'file', 'link'] as Filter[])
                  .filter((f) => f === 'all' || counts[f] > 0)
                  .map((f) => ({
                    value: f,
                    label: `${f === 'all' ? 'All' : KIND_LABEL[f]} ${counts[f]}`,
                  }))}
              />
            </div>
          )}

          {items === null || (busy && items.length === 0) ? (
            <div className="context-empty">
              <Spinner size="sm" />
            </div>
          ) : items.length === 0 ? (
            <div className="context-empty">
              <p>No context yet.</p>
              <p className="context-muted">
                Add a meeting from Wispr Flow, paste an email (⌘V), or drop a screenshot, PDF or
                transcript here.
              </p>
            </div>
          ) : (
            <div className="context-scroll">
              {busy && (
                <div className="context-adding">
                  <Spinner size="sm" /> Adding…
                </div>
              )}
              <ul className="context-list">
                {shown.map((item) => (
                  <ContextRow
                    key={item.file}
                    item={item}
                    contextPath={contextPath}
                    summarizing={summarizing.has(item.file)}
                    onOpen={() => setView({ name: 'detail', file: item.file })}
                    onCatchUp={() => catchUp([item.file])}
                    onSummarize={() => void summarize(item.file)}
                    onRemove={() => void remove(item)}
                  />
                ))}
              </ul>
            </div>
          )}

          <div className="context-footer">
            <Button variant="ghost" onClick={() => void openInFinder(contextPath)}>
              Show folder in Finder
            </Button>
            <span className="context-muted">
              Drop or paste emails, screenshots, PDFs, transcripts
            </span>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

function BriefCard({
  brief,
  hasItems,
  onOpen,
  onCatchUpAll,
}: {
  brief: string;
  hasItems: boolean;
  onOpen: () => void;
  onCatchUpAll: () => void;
}) {
  const highlights = briefHighlights(brief);
  return (
    <section className="context-brief" aria-label="What we know">
      <div className="context-brief-main">
        <h3 className="context-brief-title">What we know</h3>
        {highlights.length > 0 ? (
          <ul className="context-brief-list">
            {highlights.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          <p className="context-muted">
            {hasItems
              ? 'Nothing summarized yet — catch your agent up and it fills this in.'
              : 'Add context, then catch your agent up — it keeps this brief current.'}
          </p>
        )}
      </div>
      <div className="context-brief-actions">
        <Button variant="ghost" size="compact" onClick={onOpen}>
          Open brief
        </Button>
        {hasItems && (
          <Button variant="default" size="compact" onClick={onCatchUpAll}>
            Catch up on all
          </Button>
        )}
      </div>
    </section>
  );
}

function ContextRow({
  item,
  contextPath,
  summarizing,
  onOpen,
  onCatchUp,
  onSummarize,
  onRemove,
}: {
  item: ContextItem;
  contextPath: string;
  summarizing: boolean;
  onOpen: () => void;
  onCatchUp: () => void;
  onSummarize: () => void;
  onRemove: () => void;
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const thumb =
    item.kind === 'image' && item.attachment && !thumbFailed
      ? contextFileUrl(contextPath, item.attachment)
      : null;
  const status = summarizing
    ? 'Summarizing…'
    : item.summaryState === 'failed'
      ? 'Summary failed'
      : item.summaryState === 'pending'
        ? 'Not summarized yet'
        : null;
  const meta = [item.duration, people(item.participants), status ?? item.gist]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className="context-item">
      <button type="button" className="context-item-open" onClick={onOpen}>
        <span className={`context-item-icon${thumb ? ' has-thumb' : ''}`} aria-hidden="true">
          {thumb ? (
            <img src={thumb} alt="" onError={() => setThumbFailed(true)} />
          ) : (
            KIND_ICON[item.kind]?.(14)
          )}
        </span>
        <span className="context-item-main">
          <span className="context-item-title">{item.title}</span>
          <span className={`context-item-meta${status ? ' is-status' : ''}`}>
            {summarizing && <Spinner size="sm" />}
            {meta}
          </span>
        </span>
        <span className="context-item-date">{item.date}</span>
      </button>
      <div className="context-item-actions">
        {(item.summaryState === 'failed' || item.summaryState === 'pending') && !summarizing && (
          <Button variant="ghost" size="compact" onClick={onSummarize}>
            Summarize
          </Button>
        )}
        <Button variant="default" size="compact" onClick={onCatchUp}>
          Catch up
        </Button>
        <IconButton
          variant="ghost"
          size="compact"
          icon={<TrashIcon size={13} />}
          onClick={onRemove}
          aria-label={`Remove ${item.title}`}
          title="Remove from this project"
        />
      </div>
    </li>
  );
}

function Detail({
  projectPath,
  contextPath,
  file,
  item,
  summarizing,
  onBack,
  onCatchUp,
  onSummarize,
  onRemove,
}: {
  projectPath: string;
  contextPath: string;
  file: string;
  item: ContextItem | undefined;
  summarizing: boolean;
  onBack: () => void;
  onCatchUp: (files: string[]) => void;
  onSummarize: (file: string) => void;
  onRemove: (item: ContextItem) => void;
}) {
  const { close } = useModal('contextPanel');
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    readContextItem(projectPath, file)
      .then((body) => !cancelled && setText(body))
      .catch(() => !cancelled && setText(''));
    return () => {
      cancelled = true;
    };
  }, [projectPath, file, item?.summaryState]);

  // Show the readable part: drop the frontmatter and the image line.
  const body = (text ?? '').replace(/^---\n[\s\S]*?\n---\n+/, '').replace(/^!\[.*\]\(.*\)\n+/m, '');
  const image =
    item?.kind === 'image' && item.attachment ? contextFileUrl(contextPath, item.attachment) : null;

  return (
    <div className="context-body">
      <div className="context-toolbar">
        <IconButton
          variant="ghost"
          icon={<ArrowLeftIcon size={14} />}
          onClick={onBack}
          aria-label="Back to context"
          title="Back"
        />
        <span className="context-hint">
          {item ? `${KIND_LABEL[item.kind].replace(/s$/, '')} · ${item.date}` : 'Project brief'}
        </span>
        {item?.attachment && (
          <IconButton
            variant="ghost"
            icon={<FolderOpenIcon size={14} />}
            onClick={() => void openInFinder(`${contextPath}/${item.attachment}`)}
            aria-label="Show file in Finder"
            title="Show file in Finder"
          />
        )}
        {item && (
          <IconButton
            variant="ghost"
            icon={<TrashIcon size={14} />}
            onClick={() => onRemove(item)}
            aria-label={`Remove ${item.title}`}
            title="Remove from this project"
          />
        )}
      </div>
      <div className="context-scroll context-detail">
        {image && <img className="context-detail-image" src={image} alt={item?.title ?? ''} />}
        {text === null ? <Spinner size="sm" /> : <pre className="context-detail-text">{body}</pre>}
      </div>
      <div className="context-footer">
        <span className="context-muted">
          {summarizing ? 'Summarizing with your agent…' : `${CONTEXT_DIR}/${file}`}
        </span>
        <div className="context-footer-actions">
          {item && (item.summaryState === 'failed' || item.summaryState === 'pending') && (
            <Button variant="ghost" disabled={summarizing} onClick={() => onSummarize(item.file)}>
              Summarize
            </Button>
          )}
          {item?.kind === 'meeting' && (
            <Button
              variant="secondary"
              title="Save the notes and approved decisions into this project's docs, so the team has them"
              onClick={() => {
                close();
                startAgentWithPrompt(KIT_PROMPTS.processMeeting(`${CONTEXT_DIR}/${item.file}`));
              }}
            >
              Share with team
            </Button>
          )}
          {item && (
            <Button variant="primary" onClick={() => onCatchUp([item.file])}>
              Catch up
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Composer({
  busy,
  onBack,
  onSave,
}: {
  busy: boolean;
  onBack: () => void;
  onSave: (text: string, title?: string) => void;
}) {
  const [text, setText] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  return (
    <div className="context-body">
      <div className="context-toolbar">
        <IconButton
          variant="ghost"
          icon={<ArrowLeftIcon size={14} />}
          onClick={onBack}
          aria-label="Back to context"
          title="Back"
        />
        <input
          className="context-compose-title"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder="Title (optional — taken from the subject or first line)"
          aria-label="Title"
        />
      </div>
      <textarea
        className="context-compose-text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste an email, a Slack thread, notes — or a link (Figma, Notion, Google Doc)…"
        aria-label="Text to add"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.metaKey) onSave(text, noteTitle || undefined);
        }}
      />
      <div className="context-footer">
        <span className="context-muted">⌘↩ to add</span>
        <Button
          variant="primary"
          disabled={!text.trim() || busy}
          onClick={() => onSave(text, noteTitle || undefined)}
        >
          {busy ? <Spinner size="sm" /> : 'Add to context'}
        </Button>
      </div>
    </div>
  );
}

function Check({ checked }: { checked: boolean }) {
  return (
    <span className={`context-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
      {checked && <CheckIcon size={11} />}
    </span>
  );
}

function WisprPicker({
  projectPath,
  onBack,
  onImported,
  onCatchUp,
  onError,
}: {
  projectPath: string;
  onBack: () => void;
  onImported: (items: ContextItem[]) => void | Promise<void>;
  onCatchUp: (files: string[]) => void;
  onError: (prefix: string, error: unknown) => void;
}) {
  const [query, setQuery] = useState('');
  const [list, setList] = useState<WisprMeetingList | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      listWisprMeetings(projectPath, query, 80)
        .then((next) => {
          if (cancelled) return;
          setList(next);
          setLoadError(null);
        })
        .catch((error: unknown) => {
          if (!cancelled) setLoadError(formatCommandError(asCommandError(error)));
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [projectPath, query]);

  const { suggested, recent } = useMemo(() => {
    if (!list) return { suggested: [], recent: [] };
    const byId = new Map(list.meetings.map((m) => [m.id, m]));
    const suggestedMeetings = query
      ? []
      : list.suggested.map((id) => byId.get(id)).filter((m) => m !== undefined);
    const suggestedIds = new Set(suggestedMeetings.map((m) => m.id));
    return {
      suggested: suggestedMeetings,
      recent: list.meetings.filter((m) => !suggestedIds.has(m.id)),
    };
  }, [list, query]);

  const imported = useMemo(() => new Set(list?.imported ?? []), [list]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const runImport = async (thenCatchUp: boolean) => {
    if (selected.size === 0) return;
    setImporting(true);
    try {
      const items = await importWisprMeetings(projectPath, [...selected]);
      if (thenCatchUp) onCatchUp(items.map((r) => r.file));
      else await onImported(items);
    } catch (error) {
      onError("Couldn't import from Wispr Flow", error);
    } finally {
      setImporting(false);
    }
  };

  const renderGroup = (label: string, meetings: typeof recent) =>
    meetings.length > 0 && (
      <section className="context-group">
        <h3 className="context-group-label">
          {label} <span className="context-group-count">{meetings.length}</span>
        </h3>
        <ul className="context-list">
          {meetings.map((meeting) => {
            const isImported = imported.has(meeting.id);
            const isSelected = selected.has(meeting.id);
            return (
              <li key={meeting.id}>
                <label className={`context-pick${isSelected ? ' is-selected' : ''}`}>
                  <input
                    type="checkbox"
                    className="context-check-input"
                    checked={isSelected}
                    onChange={() => toggle(meeting.id)}
                    aria-label={`Select ${meeting.title}`}
                  />
                  <Check checked={isSelected} />
                  <span className="context-item-main">
                    <span className="context-item-title">
                      {meeting.title}
                      {isImported && <span className="context-badge">Added</span>}
                    </span>
                    <span className="context-item-meta">
                      {[
                        formatDuration(meeting.durationMs),
                        people(meeting.participants),
                        meeting.hasTranscript ? null : 'summary only',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="context-item-date">
                    {formatDay(wisprDate(meeting.createdAt))}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <div className="context-body">
      <div className="context-toolbar">
        <IconButton
          variant="ghost"
          icon={<ArrowLeftIcon size={14} />}
          onClick={onBack}
          aria-label="Back to context"
          title="Back"
        />
        <label className="context-search">
          <SearchIcon size={13} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, summaries, people…"
            aria-label="Search Wispr Flow meetings"
          />
        </label>
      </div>

      {loadError ? (
        <div className="context-empty">
          <p>{loadError}</p>
        </div>
      ) : list === null ? (
        <div className="context-empty">
          <Spinner size="sm" />
        </div>
      ) : list.meetings.length === 0 ? (
        <div className="context-empty">
          <p>No meetings match.</p>
        </div>
      ) : (
        <div className="context-scroll">
          {renderGroup('Suggested for this project', suggested)}
          {renderGroup(query ? 'Results' : 'Recent', recent)}
        </div>
      )}

      <div className="context-footer">
        <span className="context-muted">
          {selected.size > 0
            ? `${selected.size} selected`
            : 'Select the meetings that belong to this project'}
        </span>
        <div className="context-footer-actions">
          <Button
            variant="default"
            disabled={selected.size === 0 || importing}
            onClick={() => void runImport(false)}
          >
            Add
          </Button>
          <Button
            variant="primary"
            disabled={selected.size === 0 || importing}
            onClick={() => void runImport(true)}
          >
            {importing ? <Spinner size="sm" /> : 'Add & catch up'}
          </Button>
        </div>
      </div>
    </div>
  );
}
