import { useEffect, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalProvider, useModal } from '../../contexts/ModalContext';
import { PaletteContextProvider } from '../CommandPalette/paletteContext';
import { mockInvokeResponse } from '../../test/setup';
import { catchUpPrompt, type ContextItem } from '../../lib/context';
import { ContextPanel } from './ContextPanel';

const PROJECT = '/tmp/acme-agency';

function OpenOnMount() {
  const { open } = useModal('contextPanel');
  useEffect(() => open(), [open]);
  return null;
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <ModalProvider>
      <PaletteContextProvider>
        <OpenOnMount />
        {children}
      </PaletteContextProvider>
    </ModalProvider>
  );
}

const item = (over: Partial<ContextItem>): ContextItem => ({
  file: '2026-10-09-acme-homepage-kickoff.md',
  kind: 'meeting',
  title: 'Acme homepage kickoff',
  date: '2026-10-09',
  duration: '31m',
  participants: ['Alex Rivera'],
  wisprId: 'w-1',
  attachment: null,
  summaryState: null,
  gist: 'Hero gets a new headline',
  ...over,
});

const MEETING = item({});
const NOTE = item({
  file: '2026-10-12-homepage-feedback.md',
  kind: 'note',
  title: 'Homepage feedback',
  duration: null,
  participants: [],
  wisprId: null,
  gist: 'Can we make the hero image warmer?',
});
const SHOT = item({
  file: '2026-10-12-pasted-screenshot.md',
  kind: 'image',
  title: 'Pasted screenshot',
  duration: null,
  participants: [],
  wisprId: null,
  attachment: 'files/2026-10-12-pasted-screenshot.png',
  summaryState: 'failed',
  gist: null,
});

describe('ContextPanel', () => {
  it('lists items with a brief and catches the agent up on one', async () => {
    mockInvokeResponse('list_project_context', [MEETING, NOTE]);
    mockInvokeResponse(
      'read_context_item',
      '# Project brief\n\n## Decisions\n- 2026-10-09 — New hero headline (from: x.md)\n'
    );
    const onSendToAgent = vi.fn().mockReturnValue(true);
    render(<ContextPanel projectPath={PROJECT} onSendToAgent={onSendToAgent} />, {
      wrapper: Providers,
    });

    expect(await screen.findByText('Acme homepage kickoff')).toBeInTheDocument();
    expect(screen.getByText('Homepage feedback')).toBeInTheDocument();
    expect(await screen.findByText('2026-10-09 — New hero headline')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Catch up' })[0]);
    expect(onSendToAgent).toHaveBeenCalledWith(catchUpPrompt([MEETING.file]));
  });

  it('filters by type', async () => {
    mockInvokeResponse('list_project_context', [MEETING, NOTE]);
    mockInvokeResponse('read_context_item', '');
    render(<ContextPanel projectPath={PROJECT} onSendToAgent={vi.fn()} />, { wrapper: Providers });

    await screen.findByText('Homepage feedback');
    await userEvent.click(screen.getByRole('button', { name: 'Notes 1' }));
    expect(screen.queryByText('Acme homepage kickoff')).not.toBeInTheDocument();
    expect(screen.getByText('Homepage feedback')).toBeInTheDocument();
  });

  it('turns pasted text into a note', async () => {
    mockInvokeResponse('list_project_context', []);
    mockInvokeResponse('read_context_item', '');
    mockInvokeResponse('add_context_note', NOTE);
    render(<ContextPanel projectPath={PROJECT} onSendToAgent={vi.fn()} />, { wrapper: Providers });
    await screen.findByText('No context yet.');

    mockInvokeResponse('list_project_context', [NOTE]);
    const paste = new Event('paste', { bubbles: true }) as Event & {
      clipboardData: { files: File[]; getData: () => string };
    };
    paste.clipboardData = {
      files: [],
      getData: () => 'Subject: Homepage feedback\n\nCan we make the hero image warmer?',
    };
    fireEvent(window, paste);
    expect(await screen.findByText('Homepage feedback')).toBeInTheDocument();
  });

  it('offers to summarize a screenshot whose summary failed', async () => {
    mockInvokeResponse('list_project_context', [SHOT]);
    mockInvokeResponse('read_context_item', '');
    render(<ContextPanel projectPath={PROJECT} onSendToAgent={vi.fn()} />, { wrapper: Providers });

    expect(await screen.findByText(/Summary failed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Summarize' })).toBeInTheDocument();
  });

  it('shows suggested Wispr meetings first and imports the selection', async () => {
    mockInvokeResponse('list_project_context', []);
    mockInvokeResponse('read_context_item', '');
    mockInvokeResponse('wispr_list_meetings', {
      meetings: [
        {
          id: 'w-2',
          title: 'Weekly sync',
          createdAt: '2026-10-10 15:00:00.000 +00:00',
          durationMs: 600000,
          participants: [],
          hasTranscript: true,
          summaryPreview: null,
        },
        {
          id: 'w-1',
          title: 'Acme homepage kickoff',
          createdAt: '2026-10-09 15:00:00.000 +00:00',
          durationMs: 1860000,
          participants: ['Alex Rivera'],
          hasTranscript: true,
          summaryPreview: 'Hero',
        },
      ],
      suggested: ['w-1'],
      imported: [],
    });
    mockInvokeResponse('import_wispr_meetings', [MEETING]);
    render(<ContextPanel projectPath={PROJECT} onSendToAgent={vi.fn()} />, { wrapper: Providers });

    await userEvent.click(await screen.findByRole('button', { name: /^Add$/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Meeting from Wispr Flow/ }));
    const suggested = await screen.findByRole('heading', { name: /Suggested for this project/ });
    expect(suggested.parentElement).toHaveTextContent('Acme homepage kickoff');
    expect(suggested.parentElement).not.toHaveTextContent('Weekly sync');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Acme homepage kickoff' }));
    mockInvokeResponse('list_project_context', [MEETING]);
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.getByText(/Hero gets a new headline/)).toBeInTheDocument());
  });

  it('builds a catch-up prompt that keeps context private', () => {
    const prompt = catchUpPrompt(['a.md', 'b.md']);
    expect(prompt).toContain('these 2 context items');
    expect(prompt).toContain('.shiplite/context/PROJECT-BRIEF.md');
    expect(prompt).toContain('.shiplite/context/files/');
    expect(prompt).toContain('never commit');
  });
});
