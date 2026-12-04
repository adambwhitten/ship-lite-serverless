/**
 * AccountAvatar: a workspace's identity mark: its profile picture when one is
 * set, otherwise its colour with the name's initial. The caller's className
 * sets the size and shape, so the same mark fits the picker tile, the
 * settings header, and the rail.
 *
 * @module components/accounts/AccountAvatar
 */

import type { CSSProperties } from 'react';
import type { Account } from '../../lib/accounts';
import '../../styles/features/account-select.css';

export function accountInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

interface AccountAvatarProps {
  account: Pick<Account, 'name' | 'color' | 'avatar'>;
  className: string;
  /** Override the stored colour, e.g. while it is being edited. */
  color?: string;
  /** Override the stored picture, e.g. while it is being edited. */
  avatar?: string | null;
}

export function AccountAvatar({ account, className, color, avatar }: AccountAvatarProps) {
  const picture = avatar === undefined ? account.avatar : avatar;
  const fill = color ?? account.color;
  return (
    <span
      className={`${className}${picture ? ' has-avatar' : ''}`}
      // No fill behind a picture: it would show as a coloured rim at the corners.
      style={(picture ? {} : { '--account-color': fill, background: fill }) as CSSProperties}
      aria-hidden="true"
    >
      {picture ? (
        <img className="account-avatar-img" src={picture} alt="" draggable={false} />
      ) : (
        accountInitial(account.name)
      )}
    </span>
  );
}
