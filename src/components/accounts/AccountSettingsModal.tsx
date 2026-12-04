/**
 * AccountSettingsModal — edit a Workspace's name/color, view Claude/GitHub
 * connection status, manage its credential vault, and delete it.
 *
 * @module components/accounts/AccountSettingsModal
 */

import { useEffect, useRef, useState, useCallback, type ChangeEvent } from 'react';
import { ModalFrame } from '../primitives/ModalFrame';
import { Button } from '../primitives/Button';
import { TextButton } from '../primitives/TextButton';
import { Spinner } from '../primitives/Spinner';
import { PixelLoaderRings } from '../workspace/PixelLoaderRings';
import { AccountColorPicker } from './AccountColorPicker';
import { AccountAvatar } from './AccountAvatar';
import { SegmentedControl } from '../primitives/SegmentedControl';
import { ClaudeConnectModal } from '../dashboard/ClaudeConnectModal';
import { disconnectClaudeAccount } from '../../lib/agents-management';
import { GitHubIcon, VercelIcon } from '@/components/icons';
import { useWorkspaceConnect, type ConnectServiceId } from '../../hooks/useWorkspaceConnect';
import { useOptionalToast } from '../../contexts/ToastContext';
import {
  updateAccount,
  setAccountAvatar,
  clearAccountAvatar,
  deleteAccount,
  getAccountCredentialStatus,
  setAccountCredential,
  clearAccountCredential,
  CREDENTIAL_LABELS,
  CREDENTIAL_DESCRIPTIONS,
  STATUS_FIELD_TO_KEY,
  SENSITIVE_KEYS,
  CLAUDE_PLAN_LABELS,
  claudeLoginHealth,
  claudeLoginSummary,
  listClaudeLogins,
  type Account,
  type ClaudeLogin,
  type ClaudePlan,
  type AccountCredentialStatus,
  type CredentialKey,
} from '../../lib/accounts';
import { asCommandError, formatCommandError } from '../../lib/errors';
import '../../styles/features/account-select.css';

interface EditingCred {
  key: CredentialKey;
  value: string;
}

interface AccountSettingsModalProps {
  account: Account;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (account: Account) => void;
  onDeleted: (id: string) => void;
}

export function AccountSettingsModal({
  account,
  isOpen,
  onClose,
  onUpdated,
  onDeleted,
}: AccountSettingsModalProps) {
  const { showToast } = useOptionalToast();

  const [editName, setEditName] = useState(account.name);
  const [editColor, setEditColor] = useState(account.color);
  const [editPlan, setEditPlan] = useState<ClaudePlan | 'none'>(account.plan ?? 'none');
  const [claudeLogin, setClaudeLogin] = useState<ClaudeLogin | undefined>();
  const [claudeConnect, setClaudeConnect] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [credStatus, setCredStatus] = useState<AccountCredentialStatus | null>(null);
  const [isLoadingCreds, setIsLoadingCreds] = useState(false);
  const [editingCred, setEditingCred] = useState<EditingCred | null>(null);
  const [isSavingCred, setIsSavingCred] = useState(false);
  const [showValues, setShowValues] = useState<Set<CredentialKey>>(new Set());

  const loadCredStatus = useCallback(async (id: string) => {
    setIsLoadingCreds(true);
    setCredStatus(null);
    try {
      const [status, logins] = await Promise.all([
        getAccountCredentialStatus(id),
        listClaudeLogins().catch(() => []),
      ]);
      setCredStatus(status);
      setClaudeLogin((logins ?? []).find((l) => l.accountId === id));
    } finally {
      setIsLoadingCreds(false);
    }
  }, []);

  // The same shared connect layer the dashboard uses, so the two surfaces can
  // never drift. Works for any workspace (not just the active one) — this is the
  // only place to manage a *non-active* workspace's logins.
  const {
    connect: connectService,
    disconnect: disconnectService,
    modals: connectModals,
  } = useWorkspaceConnect({
    accountId: account.id,
    accountName: account.name,
    isDefault: account.isDefault,
    onChanged: () => void loadCredStatus(account.id),
  });

  useEffect(() => {
    if (!isOpen) return;
    setEditName(account.name);
    setEditColor(account.color);
    setEditPlan(account.plan ?? 'none');
    setEditingCred(null);
    void loadCredStatus(account.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, account.id]);

  const handleSave = async () => {
    if (!editName.trim()) return;
    setIsSaving(true);
    try {
      const updated = await updateAccount(
        account.id,
        editName,
        editColor,
        editPlan === 'none' ? null : editPlan
      );
      onUpdated(updated);
      showToast('Workspace updated', 'success');
    } catch (e) {
      showToast(`Failed to update: ${formatCommandError(asCommandError(e))}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // The picture is saved as soon as it is picked (like a project thumbnail),
  // independent of the name/colour edits that wait for Save Changes.
  const handleAvatarFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsSavingAvatar(true);
    try {
      onUpdated(await setAccountAvatar(account.id, file));
    } catch (err) {
      showToast(`Couldn't set picture: ${formatCommandError(asCommandError(err))}`, 'error');
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setIsSavingAvatar(true);
    try {
      onUpdated(await clearAccountAvatar(account.id));
    } catch (err) {
      showToast(`Couldn't remove picture: ${formatCommandError(asCommandError(err))}`, 'error');
    } finally {
      setIsSavingAvatar(false);
    }
  };

  // No window.confirm — in Tauri's WebKit it doesn't block (returns a truthy
  // promise), so the delete fired before the user answered. Confirmation is an
  // inline two-step in the footer instead.
  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount(account.id);
      onDeleted(account.id);
      showToast('Workspace deleted', 'success');
    } catch (e) {
      showToast(`Failed to delete: ${formatCommandError(asCommandError(e))}`, 'error');
      setIsDeleting(false);
    }
  };

  const handleSaveCred = async () => {
    if (!editingCred || !editingCred.value.trim()) return;
    setIsSavingCred(true);
    try {
      await setAccountCredential(account.id, editingCred.key, editingCred.value);
      setEditingCred(null);
      await loadCredStatus(account.id);
      showToast('Credential saved', 'success');
    } catch (e) {
      showToast(`Failed to save: ${formatCommandError(asCommandError(e))}`, 'error');
    } finally {
      setIsSavingCred(false);
    }
  };

  const handleClearCred = async (key: CredentialKey) => {
    try {
      await clearAccountCredential(account.id, key);
      await loadCredStatus(account.id);
      showToast('Credential removed', 'success');
    } catch (e) {
      showToast(`Failed to clear: ${formatCommandError(asCommandError(e))}`, 'error');
    }
  };

  const handleClaudeDisconnect = async () => {
    try {
      await disconnectClaudeAccount(account.id);
      await loadCredStatus(account.id);
      showToast('Claude disconnected', 'success');
    } catch (e) {
      showToast(`Failed to disconnect: ${formatCommandError(asCommandError(e))}`, 'error');
    }
  };

  const toggleShowValue = (key: CredentialKey) => {
    setShowValues((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const credRows = credStatus
    ? (Object.entries(STATUS_FIELD_TO_KEY) as [keyof AccountCredentialStatus, CredentialKey][])
    : [];

  return (
    <>
      <ModalFrame
        isOpen={isOpen}
        onClose={onClose}
        title="Workspace Settings"
        className="account-modal-frame"
        pattern
      >
        <div className="account-detail">
          <div className="account-detail-scroll">
            {/* Profile — how the workspace is recognised: name, picture, colour. */}
            <div>
              <div className="account-section-title">Profile</div>
              <div className="account-cred-list">
                <div className="account-cred-row account-profile-row">
                  <AccountAvatar
                    account={account}
                    color={editColor}
                    className="account-settings-avatar"
                  />
                  <div className="account-profile-fields">
                    <input
                      className="account-name-input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Workspace name"
                      aria-label="Workspace name"
                    />
                    <div className="account-avatar-actions">
                      <Button
                        size="compact"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={isSavingAvatar}
                      >
                        {isSavingAvatar ? <Spinner size="sm" /> : 'Upload picture'}
                      </Button>
                      {account.avatar && (
                        <Button
                          variant="ghost"
                          size="compact"
                          onClick={() => void handleRemoveAvatar()}
                          disabled={isSavingAvatar}
                        >
                          Remove
                        </Button>
                      )}
                      <span className="account-avatar-hint">
                        {account.avatar
                          ? 'Shown instead of the coloured letter.'
                          : 'PNG, JPEG, GIF or WebP. Cropped to a square.'}
                      </span>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/gif,image/webp"
                        className="account-avatar-input"
                        onChange={(e) => void handleAvatarFile(e)}
                      />
                    </div>
                  </div>
                </div>
                <div className="account-cred-row">
                  <span className="account-cred-label">Colour</span>
                  <div className="account-cred-status">
                    <AccountColorPicker value={editColor} onChange={setEditColor} />
                  </div>
                </div>
              </div>
            </div>

            {/* Claude — the workspace's own one-year subscription login. */}
            <div>
              <div className="account-section-title">Claude</div>
              {isLoadingCreds ? (
                <PixelLoaderRings className="account-settings-loader" size="md" />
              ) : (
                <div className="account-cred-list">
                  <div className="account-cred-row account-service-row">
                    <span className="account-cred-label">
                      <span
                        className={`account-claude-dot is-${claudeLoginHealth(claudeLogin)}`}
                        aria-hidden="true"
                      />
                      {claudeLogin?.email ?? credStatus?.claudeAuthEmail ?? 'Claude Code'}
                    </span>
                    <div className="account-cred-status">
                      <span className="account-cred-description">
                        {claudeLoginSummary(claudeLogin)}
                      </span>
                      <div className="account-cred-actions">
                        <Button
                          variant={claudeLogin?.source === 'token' ? 'ghost' : 'primary'}
                          size="compact"
                          onClick={() => setClaudeConnect(true)}
                        >
                          {claudeLogin?.source === 'token' || claudeLogin?.source === 'expired'
                            ? 'Reconnect'
                            : 'Connect'}
                        </Button>
                        {(claudeLogin?.source === 'token' || claudeLogin?.source === 'expired') && (
                          <Button
                            variant="danger"
                            size="compact"
                            onClick={() => void handleClaudeDisconnect()}
                          >
                            Disconnect
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="account-section-title account-plan-title">Plan</div>
              <SegmentedControl<ClaudePlan | 'none'>
                aria-label="Claude plan"
                value={editPlan}
                onValueChange={setEditPlan}
                options={[
                  { value: 'none', label: 'Not set' },
                  ...(Object.keys(CLAUDE_PLAN_LABELS) as ClaudePlan[]).map((plan) => ({
                    value: plan,
                    label: CLAUDE_PLAN_LABELS[plan],
                  })),
                ]}
              />
              <p className="account-settings-hint">
                Billed to this account’s plan, never pay-per-token. Agent terminals ignore any
                Anthropic API key in your environment.
              </p>
            </div>

            {/* Coding agents — status only; sign-in is managed from the dashboard's
              Workspace accounts card (which also owns install / default state). */}
            <div>
              <div className="account-section-title">Coding agents</div>
              {isLoadingCreds ? (
                <PixelLoaderRings className="account-settings-loader" size="md" />
              ) : (
                <div className="account-cred-list">
                  {(
                    [
                      { label: 'Codex', identity: credStatus?.codexAuthEmail },
                      { label: 'Opencode', identity: credStatus?.opencodeAuthEmail },
                    ] as const
                  ).map((row) => (
                    <div key={row.label} className="account-cred-row">
                      <span className="account-cred-label">{row.label}</span>
                      <div className="account-cred-status">
                        <span className={`account-cred-badge ${row.identity ? 'set' : 'unset'}`}>
                          {row.identity ? 'Connected' : 'Not connected'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="account-settings-hint">
                Sign coding agents in from the dashboard’s <strong>Workspace accounts</strong> card.
              </p>
            </div>

            {/* Services — actionable via the same shared connect layer as the
              dashboard, so the two surfaces stay in sync. */}
            <div>
              <div className="account-section-title">Services</div>
              {isLoadingCreds ? (
                <PixelLoaderRings className="account-settings-loader" size="md" />
              ) : (
                <div className="account-cred-list">
                  {(
                    [
                      {
                        id: 'github' as ConnectServiceId,
                        label: 'GitHub',
                        icon: <GitHubIcon size={16} />,
                        identity: credStatus?.githubAuthEmail ?? null,
                      },
                      {
                        id: 'vercel' as ConnectServiceId,
                        label: 'Vercel',
                        icon: <VercelIcon size={14} />,
                        identity: credStatus?.vercelUsername ?? null,
                      },
                    ] as const
                  ).map((svc) => {
                    const connected = !!svc.identity;
                    return (
                      <div key={svc.id} className="account-cred-row account-service-row">
                        <span className="account-cred-label">
                          {svc.icon} {svc.label}
                        </span>
                        <div className="account-cred-status">
                          <span className={`account-cred-badge ${connected ? 'set' : 'unset'}`}>
                            {connected ? `Connected as ${svc.identity}` : 'Not connected'}
                          </span>
                          <div className="account-cred-actions">
                            {connected ? (
                              <>
                                <Button
                                  variant="ghost"
                                  size="compact"
                                  onClick={() => connectService(svc.id)}
                                >
                                  {account.isDefault ? 'Sign in again' : 'Switch'}
                                </Button>
                                {!account.isDefault && (
                                  <Button
                                    variant="danger"
                                    size="compact"
                                    onClick={() => void disconnectService(svc.id)}
                                  >
                                    Disconnect
                                  </Button>
                                )}
                              </>
                            ) : (
                              <Button
                                variant="primary"
                                size="compact"
                                onClick={() => connectService(svc.id)}
                              >
                                Connect
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Credential vault */}
            <div>
              <div className="account-section-title">Credential Vault</div>
              {isLoadingCreds ? (
                <PixelLoaderRings className="account-settings-loader" size="md" />
              ) : (
                <div className="account-cred-list">
                  {credRows.map(([statusField, key]) => {
                    const isSet = credStatus ? credStatus[statusField] : false;
                    const isEditing = editingCred?.key === key;
                    const isSensitive = SENSITIVE_KEYS.has(key);
                    const revealed = showValues.has(key);

                    return (
                      <div
                        key={key}
                        className={`account-cred-row${isEditing ? ' is-editing' : ''}`}
                      >
                        {isEditing ? (
                          <div className="account-cred-input-row">
                            <input
                              className="account-cred-input"
                              type={isSensitive && !revealed ? 'password' : 'text'}
                              value={editingCred.value}
                              onChange={(e) => setEditingCred({ key, value: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleSaveCred();
                                if (e.key === 'Escape') setEditingCred(null);
                              }}
                              autoFocus
                              placeholder={isSensitive ? '••••••••' : CREDENTIAL_LABELS[key]}
                            />
                            {isSensitive && (
                              <TextButton
                                onClick={() => toggleShowValue(key)}
                                title={revealed ? 'Hide' : 'Show'}
                              >
                                {revealed ? 'Hide' : 'Show'}
                              </TextButton>
                            )}
                            <div className="account-cred-actions">
                              <Button
                                variant="primary"
                                size="compact"
                                onClick={() => void handleSaveCred()}
                                disabled={!editingCred.value.trim() || isSavingCred}
                              >
                                {isSavingCred ? <Spinner size="sm" /> : 'Save'}
                              </Button>
                              <Button
                                variant="ghost"
                                size="compact"
                                onClick={() => setEditingCred(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="account-cred-info">
                              <span className="account-cred-label">{CREDENTIAL_LABELS[key]}</span>
                              <span className="account-cred-description">
                                {CREDENTIAL_DESCRIPTIONS[key]}
                              </span>
                            </div>
                            <div className="account-cred-status">
                              <span className={`account-cred-badge ${isSet ? 'set' : 'unset'}`}>
                                {isSet ? 'Set' : 'Not set'}
                              </span>
                              <div className="account-cred-actions">
                                <Button
                                  variant="ghost"
                                  size="compact"
                                  onClick={() => setEditingCred({ key, value: '' })}
                                >
                                  {isSet ? 'Update' : 'Set'}
                                </Button>
                                {isSet && (
                                  <Button
                                    variant="danger"
                                    size="compact"
                                    onClick={() => void handleClearCred(key)}
                                  >
                                    Clear
                                  </Button>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="account-detail-footer">
            {account.isDefault ? (
              <>
                <span className="account-detail-footer-note">
                  This is your main workspace, so it can’t be deleted.
                </span>
                <Button
                  variant="primary"
                  onClick={() => void handleSave()}
                  disabled={!editName.trim() || isSaving}
                >
                  {isSaving ? <Spinner size="sm" /> : 'Save Changes'}
                </Button>
              </>
            ) : confirmingDelete ? (
              <div className="account-delete-confirm">
                <span className="account-delete-confirm-text">
                  Delete “{account.name}”? Its stored credentials are removed and any projects in it
                  move to your main workspace. Your files aren’t touched.
                </span>
                <div className="account-delete-confirm-actions">
                  <Button
                    variant="ghost"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={isDeleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => void handleDelete()}
                    disabled={isDeleting}
                  >
                    {isDeleting ? <Spinner size="sm" /> : 'Delete'}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <Button variant="danger" onClick={() => setConfirmingDelete(true)}>
                  Delete Workspace
                </Button>
                <Button
                  variant="primary"
                  onClick={() => void handleSave()}
                  disabled={!editName.trim() || isSaving}
                >
                  {isSaving ? <Spinner size="sm" /> : 'Save Changes'}
                </Button>
              </>
            )}
          </div>
        </div>
      </ModalFrame>
      {connectModals}
      {claudeConnect && (
        <ClaudeConnectModal
          workspaceName={account.name}
          accountId={account.id}
          reconnect={claudeLogin?.source === 'token' || claudeLogin?.source === 'expired'}
          initialEmail={claudeLogin?.email}
          onSuccess={(email) => {
            setClaudeConnect(false);
            showToast(email ? `Connected Claude as ${email}` : 'Connected Claude', 'success');
            void loadCredStatus(account.id);
          }}
          onClose={() => setClaudeConnect(false)}
        />
      )}
    </>
  );
}
