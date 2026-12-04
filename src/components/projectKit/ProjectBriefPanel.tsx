/**
 * The Brief popup: where the project stands, read from its committed docs
 * (docs/CURRENT-STATE.md, docs/DECISIONS.md, docs/handoffs/) plus open pull
 * requests. "Brief me" asks an agent for the fuller, cross-checked version.
 */

import { useEffect, useState } from 'react';
import { useModal } from '../../contexts/ModalContext';
import { useAsyncState } from '../../hooks/useAsyncState';
import { listPullRequests } from '../../lib/branches';
import { startAgentWithPrompt } from '../../lib/agentRequests';
import {
  KIT_PROMPTS,
  readProjectBrief,
  setUpProjectKit,
  type ProjectBrief,
} from '../../lib/projectKit';
import { Tabs, TabsList, TabsPanel, TabsTab } from '../primitives/Tabs';
import { useOptionalToast } from '../../contexts/ToastContext';
import { Button } from '../primitives/Button';
import { ModalFrame } from '../primitives/ModalFrame';
import { Spinner } from '../primitives/Spinner';

interface ProjectBriefPanelProps {
  projectPath: string;
}

/** CURRENT-STATE.md as paragraphs, its `##` headings shown as small labels. */
function stateBlocks(text: string): { heading: boolean; text: string }[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block && !block.startsWith('# '))
    .map((block) =>
      block.startsWith('## ')
        ? { heading: true, text: block.slice(3) }
        : { heading: false, text: block }
    );
}

type BriefTab = 'now' | 'setup' | 'people';

/** What was entered when the project was set up, as it now reads in docs/. */
function SetupTab({ setup }: { setup: ProjectBrief['setup'] }) {
  const rows: [string, string | null][] = [
    ['Started', setup.started?.replace(/^Started /, '').replace(/\.$/, '') ?? null],
    ['GitHub', setup.githubOwner],
    ['Client', setup.client],
    ...setup.links.map(([label, value]): [string, string] => [label, value]),
  ];
  const filled = rows.filter((row): row is [string, string] => !!row[1]);
  return (
    <>
      <section className="context-group">
        <h3 className="context-group-label">What we&apos;re building</h3>
        <p className="project-brief-text">{setup.summary ?? 'Not written yet.'}</p>
      </section>
      {filled.length > 0 && (
        <section className="context-group">
          <h3 className="context-group-label">Details</h3>
          <ul className="context-list">
            {filled.map(([label, value]) => (
              <li key={label} className="project-brief-row">
                <span className="context-muted">{label}</span>
                {/^https?:\/\//.test(value) ? (
                  <a className="project-brief-link" href={value} target="_blank" rel="noreferrer">
                    {value}
                  </a>
                ) : (
                  <span>{value}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function ProjectBriefPanel({ projectPath }: ProjectBriefPanelProps) {
  const { isOpen, close } = useModal('projectBrief');
  const [tab, setTab] = useState<BriefTab>('now');
  const { showToast } = useOptionalToast();
  const brief = useAsyncState(readProjectBrief);
  const prs = useAsyncState(listPullRequests);
  const { execute: loadBrief } = brief;
  const { execute: loadPrs } = prs;

  useEffect(() => {
    if (!isOpen) return;
    void loadBrief(projectPath);
    void loadPrs(projectPath).catch(() => null);
  }, [isOpen, projectPath, loadBrief, loadPrs]);

  const briefMe = () => {
    close();
    startAgentWithPrompt(KIT_PROMPTS.brief);
  };

  const data = brief.data;
  const openPrs = (prs.data ?? []).filter((pr) => pr.state === 'OPEN');

  return (
    <ModalFrame isOpen={isOpen} onClose={close} title="Brief" className="context-modal">
      <div className="context-body">
        {!data ? (
          <div className="context-empty">
            <Spinner />
          </div>
        ) : !data.hasDocs ? (
          <div className="context-empty">
            <p>This project doesn&apos;t have project docs yet.</p>
            <p className="context-muted">
              The project kit adds team rules, docs and skills. Nothing you have is overwritten, and
              your agent reviews it with you.
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                close();
                void setUpProjectKit(projectPath).catch((err: unknown) =>
                  showToast(`Couldn't set up the project kit: ${String(err)}`, 'error')
                );
              }}
            >
              Set up project kit
            </Button>
          </div>
        ) : (
          <Tabs
            className="project-brief-tabset"
            value={tab}
            onValueChange={(next) => setTab(next as BriefTab)}
          >
            <TabsList className="project-brief-tabs" aria-label="Brief">
              <TabsTab value="now">Now</TabsTab>
              <TabsTab value="setup">Setup</TabsTab>
              <TabsTab value="people">People</TabsTab>
            </TabsList>
            <TabsPanel value="now" className="context-scroll">
              <section className="context-group">
                <h3 className="context-group-label">Current state</h3>
                {stateBlocks(data.currentState ?? '').map((block, i) =>
                  block.heading ? (
                    <h4 key={i} className="project-brief-subhead">
                      {block.text}
                    </h4>
                  ) : (
                    <p key={i} className="project-brief-text">
                      {block.text}
                    </p>
                  )
                )}
              </section>

              <section className="context-group">
                <h3 className="context-group-label">Recent decisions</h3>
                {data.decisions.length === 0 ? (
                  <p className="project-brief-text context-muted">None recorded yet.</p>
                ) : (
                  <ul className="context-list">
                    {data.decisions.map((d) => (
                      <li key={d.title} className="project-brief-row">
                        <span>{d.title}</span>
                        {d.status && <span className="context-badge">{d.status}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {openPrs.length > 0 && (
                <section className="context-group">
                  <h3 className="context-group-label">Open pull requests</h3>
                  <ul className="context-list">
                    {openPrs.map((pr) => (
                      <li key={pr.number} className="project-brief-row">
                        <span>
                          #{pr.number} {pr.title}
                        </span>
                        <span className="context-muted">
                          {pr.author}
                          {pr.isDraft ? ', draft' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </TabsPanel>
            <TabsPanel value="setup" className="context-scroll">
              <SetupTab setup={data.setup} />
            </TabsPanel>
            <TabsPanel value="people" className="context-scroll">
              {data.setup.people && (
                <section className="context-group">
                  <h3 className="context-group-label">Who&apos;s on it</h3>
                  <p className="project-brief-text">{data.setup.people}</p>
                </section>
              )}

              <section className="context-group">
                <h3 className="context-group-label">Handoffs</h3>
                {data.handoffs.length === 0 ? (
                  <p className="project-brief-text context-muted">No one has checkpointed yet.</p>
                ) : (
                  <ul className="context-list">
                    {data.handoffs.map((h) => (
                      <li key={h.person} className="project-brief-row">
                        <span>
                          <strong className="project-brief-person">{h.person}</strong> {h.summary}
                        </span>
                        <span className="context-muted">{h.updated ?? 'not committed'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </TabsPanel>
          </Tabs>
        )}
        <div className="context-footer">
          <span className="context-muted">From docs/ in this project</span>
          <div className="context-footer-actions">
            <Button variant="primary" onClick={briefMe}>
              Brief me
            </Button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
