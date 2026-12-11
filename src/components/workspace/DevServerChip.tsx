/**
 * DevServerChip — the project's dev server, shown next to the project name in
 * the agent panel header: a status dot and `localhost:PORT`. Clicking it opens
 * the server's logs; restart and open-in-browser appear beside it.
 *
 * @module components/workspace/DevServerChip
 */

import { Button } from '../primitives/Button';
import { IconButton } from '../primitives/IconButton';
import { ResetIcon } from '@/components/icons';
import { BrowserDropdown } from '../preview/BrowserDropdown';

export interface DevServerChipProps {
  url?: string;
  running: boolean;
  restarting: boolean;
  onOpenLogs?: () => void;
  onRestart?: () => void;
}

function hostOf(url: string | undefined): string {
  if (!url) return 'Dev server';
  try {
    return new URL(url).host;
  } catch {
    return 'Dev server';
  }
}

export function DevServerChip({
  url,
  running,
  restarting,
  onOpenLogs,
  onRestart,
}: DevServerChipProps) {
  const state = restarting ? 'is-restarting' : running ? 'is-running' : 'is-stopped';
  return (
    <span className="dev-server-chip">
      <Button
        variant="ghost"
        size="compact"
        className="dev-server-chip__main"
        leftIcon={<span className={`dev-server-chip__dot ${state}`} aria-hidden />}
        onClick={onOpenLogs}
        disabled={!onOpenLogs}
        title={restarting ? 'Restarting the dev server' : 'Dev server logs'}
      >
        {restarting ? 'Restarting…' : hostOf(url)}
      </Button>
      {onRestart && !restarting && (
        <IconButton
          variant="ghost"
          size="compact"
          className="dev-server-chip__action"
          icon={<ResetIcon size={12} />}
          onClick={onRestart}
          aria-label="Restart dev server"
          title="Restart dev server"
        />
      )}
      {url && running && (
        <BrowserDropdown
          url={url}
          buttonClassName="dev-server-chip__action"
          buttonVariant="ghost"
          iconOnly
        />
      )}
    </span>
  );
}
