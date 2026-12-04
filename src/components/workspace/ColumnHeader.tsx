/**
 * ColumnHeader — the 46px top strip of a workspace column.
 *
 * There is no full-width titlebar: like Cursor (and native macOS split views),
 * each column's header *is* the top of the window. They share one height and
 * one background, so together they read as a single continuous bar. Every
 * header doubles as a window-drag region (double-click to zoom).
 *
 * @module components/workspace/ColumnHeader
 */

import type { ReactNode } from 'react';
import { useWindowDrag } from '../../hooks/useWindowDrag';

interface ColumnHeaderProps {
  /** Left-aligned content (title, tabs). */
  children?: ReactNode;
  /** Right-aligned controls. */
  actions?: ReactNode;
  className?: string;
}

export function ColumnHeader({ children, actions, className }: ColumnHeaderProps) {
  const drag = useWindowDrag();

  return (
    <div
      className={`column-header${className ? ` ${className}` : ''}`}
      onMouseDown={drag.onMouseDown}
      onDoubleClick={drag.onDoubleClick}
    >
      <div className="column-header__main">{children}</div>
      {actions && <div className="column-header__actions">{actions}</div>}
    </div>
  );
}
