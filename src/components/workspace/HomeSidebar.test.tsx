import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HomeSidebar } from './HomeSidebar';
import { ModalProvider } from '../../contexts/ModalContext';
import { PaletteContextProvider } from '../CommandPalette/paletteContext';

// Accounts load over Tauri IPC, which isn't available here — and the sidebar
// reads `accounts.length` during render.
vi.mock('../../hooks/useActiveAccount', () => ({
  useActiveAccount: () => ({ activeAccount: null, accounts: [] }),
}));

function renderSidebar(ui: React.ReactElement) {
  return render(
    <ModalProvider>
      <PaletteContextProvider>{ui}</PaletteContextProvider>
    </ModalProvider>
  );
}

const props = {
  activeNav: 'home' as const,
  onGoHome: vi.fn(),
  onGoWorkflows: vi.fn(),
  onGoInbox: vi.fn(),
  inboxUnreadCount: 0,
  isSidebarHidden: false,
  onToggleSidebar: vi.fn(),
  onOpenProjectPicker: vi.fn(),
  projects: [],
  onSelectProject: vi.fn(),
  onCloseProject: vi.fn(),
  onSelectProjectTab: vi.fn(),
  isProjectDevServerRunning: () => false,
  onSwitchAccount: vi.fn(),
};

describe('HomeSidebar', () => {
  it('has no Workflows or Inbox on the Projects side (they live under Lite Bots now)', () => {
    renderSidebar(<HomeSidebar {...props} activeNav="home" />);
    expect(screen.queryByRole('button', { name: 'Workflows' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inbox' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'true');
  });

  it('has no Team destination — Team lives inside a project', () => {
    // It was briefly a home-level screen reading across eight projects at once.
    // What it answered from out here was worth less than it cost, and comments
    // in particular cannot be acted on without opening the project anyway.
    renderSidebar(<HomeSidebar {...props} activeNav="home" />);
    expect(screen.queryByRole('button', { name: 'Team' })).not.toBeInTheDocument();
  });

  it('collapses to an icon strip that can always be expanded again', () => {
    const onToggleSidebar = vi.fn();
    renderSidebar(<HomeSidebar {...props} isSidebarHidden onToggleSidebar={onToggleSidebar} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show sidebar' }));
    expect(onToggleSidebar).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Workflows' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });
});
