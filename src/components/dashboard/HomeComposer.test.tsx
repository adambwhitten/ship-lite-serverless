import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HomeComposer } from './HomeComposer';

const mocks = vi.hoisted(() => ({
  queueHandoff: vi.fn(),
  availableProjectSlug: vi.fn((name: string) => Promise.resolve(name)),
  scaffoldProject: vi.fn((_t: unknown, slug: string) =>
    Promise.resolve(`/Users/me/ShipStudio/${slug}`)
  ),
}));

vi.mock('../../lib/workflowHandoff', () => ({ queueHandoff: mocks.queueHandoff }));
vi.mock('../../lib/analytics', () => ({ trackError: vi.fn(), trackEvent: vi.fn() }));
vi.mock('../../lib/projectCreation', () => ({
  CREATE_FLOW_EXIT_MESSAGES: {},
  availableProjectSlug: mocks.availableProjectSlug,
  scaffoldProject: mocks.scaffoldProject,
}));
vi.mock('../../contexts/ModalContext', () => ({ useModal: () => ({ open: vi.fn() }) }));
vi.mock('../../commands/useCommands', () => ({ useCommands: vi.fn() }));

const PROJECTS = [{ name: 'ship-lite', path: '/Users/me/ShipStudio/ship-lite', last_opened: 5 }];

function setup() {
  const props = {
    projects: PROJECTS,
    onSelectProject: vi.fn(),
    onProjectCreated: vi.fn(),
    onCreateProject: vi.fn(),
  };
  render(<HomeComposer {...props} />);
  const input = screen.getByRole('textbox', { name: 'What do you want to work on?' });
  const type = (value: string) => fireEvent.change(input, { target: { value } });
  const enter = () => fireEvent.keyDown(input, { key: 'Enter' });
  return { props, type, enter };
}

describe('HomeComposer', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens a named project without a prompt', () => {
    const { props, type, enter } = setup();
    type('continue working on ship lite');
    expect(screen.getByText('Opens ship-lite.')).toBeInTheDocument();
    enter();
    expect(mocks.queueHandoff).not.toHaveBeenCalled();
    expect(props.onSelectProject).toHaveBeenCalledWith({
      name: 'ship-lite',
      path: PROJECTS[0].path,
      thumbnail: null,
    });
  });

  it('queues a task for a new agent in the named project', () => {
    const { props, type, enter } = setup();
    type('fix the nav in ship lite');
    expect(screen.getByText('Opens ship-lite and gives this to a new agent.')).toBeInTheDocument();
    enter();
    expect(mocks.queueHandoff).toHaveBeenCalledWith(PROJECTS[0].path, 'fix the nav in ship lite');
    expect(props.onSelectProject).toHaveBeenCalled();
  });

  it('creates a new project from the matching template, then hands the text over', async () => {
    const { props, type, enter } = setup();
    type('build me an html website for a bakery');
    expect(
      screen.getByText('Creates bakery-website from HTML/CSS/JS, then gives this to a new agent.')
    ).toBeInTheDocument();
    enter();
    await waitFor(() => expect(props.onProjectCreated).toHaveBeenCalled());
    expect(mocks.scaffoldProject).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'html-basic' }),
      'bakery-website',
      expect.any(Function)
    );
    expect(mocks.queueHandoff).toHaveBeenCalledWith(
      '/Users/me/ShipStudio/bakery-website',
      'build me an html website for a bakery'
    );
    expect(props.onProjectCreated).toHaveBeenCalledWith('/Users/me/ShipStudio/bakery-website');
  });

  it('shows a creation failure under the box and keeps the text', async () => {
    mocks.scaffoldProject.mockRejectedValueOnce(new Error('disk full'));
    const { props, type, enter } = setup();
    type('build me an html website');
    enter();
    expect(await screen.findByRole('alert')).toHaveTextContent('disk full');
    expect(props.onProjectCreated).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toHaveValue('build me an html website');
  });

  it('does nothing on Enter with no text, and Shift+Enter never sends', () => {
    const { props, type, enter } = setup();
    enter();
    type('open ship lite');
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', shiftKey: true });
    expect(props.onSelectProject).not.toHaveBeenCalled();
  });
});
