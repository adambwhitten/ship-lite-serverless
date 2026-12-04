/**
 * Make an element a window-drag region (double-click zooms), like a native
 * titlebar. Clicks on interactive children (buttons, inputs, menus, tabs)
 * pass through untouched.
 *
 * @module hooks/useWindowDrag
 */

import { useCallback, type MouseEvent } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';

const INTERACTIVE = 'button, a, input, select, [role="button"], [role="menu"], [role="tab"]';

export function useWindowDrag() {
  const onMouseDown = useCallback((event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest(INTERACTIVE)) return;
    event.preventDefault();
    void getCurrentWindow().startDragging();
  }, []);

  const onDoubleClick = useCallback((event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest(INTERACTIVE)) return;
    const win = getCurrentWindow();
    void win.isMaximized().then((maximized) => {
      void (maximized ? win.unmaximize() : win.maximize());
    });
  }, []);

  return { onMouseDown, onDoubleClick };
}
