/**
 * ClaudeConnectModal — give a workspace its own one-year Claude login.
 *
 * @module components/dashboard/ClaudeConnectModal
 */

import { useRef, useState } from 'react';
import { ClaudeConnectTerminal } from './ClaudeConnectTerminal';
import { ModalFrame } from '../primitives/ModalFrame';
import { Button } from '../primitives/Button';

/**
 * Modal for connecting a workspace's isolated Claude login.
 *
 * Two phases:
 *  1. **Email** — the user names the account (display-only) and continues.
 *  2. **Terminal** — a backend-owned PTY runs `claude setup-token`: the browser
 *     opens, the user signs in, then pastes the shown code into the embedded
 *     terminal. Rust scrapes + stores the token (never crossing to the webview)
 *     and signals capture, at which point we report success.
 */
export function ClaudeConnectModal({
  workspaceName,
  accountId,
  reconnect,
  initialEmail,
  onSuccess,
  onClose,
}: {
  workspaceName: string;
  accountId: string;
  reconnect: boolean;
  /** Prefill for a reconnect, so the same account is suggested. */
  initialEmail?: string | null;
  onSuccess: (email?: string) => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<'email' | 'terminal'>('email');
  const [email, setEmail] = useState(initialEmail ?? '');
  // A fresh session id per terminal attempt so "Start over" spawns a new PTY.
  const [sessionId, setSessionId] = useState('');
  const [exited, setExited] = useState(false);
  // Latch capture so a near-simultaneous exit event can't fire a failure toast.
  const capturedRef = useRef(false);

  const trimmedEmail = email.trim() || undefined;

  const beginTerminal = () => {
    capturedRef.current = false;
    setExited(false);
    setSessionId(crypto.randomUUID());
    setPhase('terminal');
  };

  return (
    <ModalFrame
      isOpen
      onClose={onClose}
      title={reconnect ? 'Reconnect Claude' : 'Connect Claude'}
      className={phase === 'terminal' ? 'agents-panel-terminal-modal' : 'connect-modal'}
    >
      {phase === 'email' ? (
        <div className="connect-modal-body">
          <p>
            A browser window will open. Sign in with the Claude account you want{' '}
            <strong>{workspaceName}</strong> to use. Ship Lite saves a one-year token for this
            workspace, billed to that account’s Claude plan — it won’t sign out when other
            workspaces are busy. Check the browser is signed in to the right account first.
          </p>
          <label className="connect-modal-field">
            <span>
              Account email <span className="connect-modal-muted">(shown on the card)</span>
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') beginTerminal();
              }}
            />
          </label>
          <div className="connect-modal-actions">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={beginTerminal}>
              Continue
            </Button>
          </div>
        </div>
      ) : (
        <div className="connect-modal-terminal-phase">
          <p className="connect-modal-instructions">
            Sign in in the browser, then <strong>paste the code it shows</strong> into the terminal
            below and press Enter.
          </p>
          <div className="agents-panel-terminal-body">
            <ClaudeConnectTerminal
              key={sessionId}
              sessionId={sessionId}
              accountId={accountId}
              email={trimmedEmail}
              onCaptured={() => {
                capturedRef.current = true;
                onSuccess(trimmedEmail);
              }}
              onExit={() => {
                // Token already captured → success path handles close. Otherwise
                // the user cancelled or login failed; offer a retry.
                if (!capturedRef.current) setExited(true);
              }}
            />
          </div>
          {exited && (
            <div className="connect-modal-actions">
              <span className="connect-modal-muted">Login didn't finish.</span>
              <Button variant="secondary" onClick={beginTerminal}>
                Start over
              </Button>
            </div>
          )}
        </div>
      )}
    </ModalFrame>
  );
}
