/**
 * Settings > Figma: where the Ship Lite Bridge plugin lives, and which Figma
 * files are connected right now.
 */

import { useCallback, useState } from 'react';
import { useOptionalToast } from '../../../contexts/ToastContext';
import { usePolling } from '../../../hooks/usePolling';
import { getFigmaStatus, revealFigmaPlugin, type FigmaStatus } from '../../../lib/figma';
import { Button } from '../../primitives/Button';

/** "Show plugin in Finder", for the one-time import into Figma. */
export function FigmaPluginButton() {
  const { showToast } = useOptionalToast();
  return (
    <Button
      variant="secondary"
      size="compact"
      onClick={() =>
        void revealFigmaPlugin().catch((err: unknown) =>
          showToast(`Couldn't show the plugin: ${String(err)}`, 'error')
        )
      }
    >
      Show plugin in Finder
    </Button>
  );
}

/** The Figma files with the plugin running, refreshed while Settings is open. */
export function FigmaConnectedFiles() {
  const [status, setStatus] = useState<FigmaStatus | null>(null);
  const refresh = useCallback(async () => {
    const next = await getFigmaStatus().catch(() => null);
    setStatus(next);
    return next;
  }, []);

  usePolling(refresh, { intervalMs: 4000, name: 'figma-status' });

  if (!status) return null;
  if (status.files.length === 0) {
    return <span className="figma-settings-muted">No Figma files connected right now.</span>;
  }
  return (
    <ul className="figma-settings-files">
      {status.files.map((f) => (
        <li key={f.session}>
          <span className="figma-settings-file">{f.file || 'Untitled'}</span>
          <span className="figma-settings-muted">
            {[f.page, f.user].filter(Boolean).join(', ')}
          </span>
        </li>
      ))}
    </ul>
  );
}
