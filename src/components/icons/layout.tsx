import NewWorkspaceSvg from '../../assets/icons/new-workspace.svg?react';
import MoveToWorkspaceSvg from '../../assets/icons/move-to-workspace.svg?react';
import BreakpointFullSvg from '../../assets/icons/breakpoint-full.svg?react';
import FolderStackSvg from '../../assets/icons/old-icons/folder-stack.svg?react';
import PanelLayoutSvg from '../../assets/icons/template.svg?react';
import DragHandleSvg from '../../assets/icons/drag-handle.svg?react';
import UBookOpenSvg from '../../assets/icons/untitled/book-open.svg?react';
import UCameraSvg from '../../assets/icons/untitled/camera.svg?react';
import UColumnsSvg from '../../assets/icons/untitled/columns.svg?react';
import UCropSvg from '../../assets/icons/untitled/crop.svg?react';
import UExpandSvg from '../../assets/icons/untitled/expand.svg?react';
import UEyeSvg from '../../assets/icons/untitled/eye.svg?react';
import UEyeOffSvg from '../../assets/icons/untitled/eye-off.svg?react';
import UHomeSvg from '../../assets/icons/untitled/home.svg?react';
import ULaptopSvg from '../../assets/icons/untitled/laptop.svg?react';
import ULayersTwoSvg from '../../assets/icons/untitled/layers-two.svg?react';
import ULayoutLeftSvg from '../../assets/icons/untitled/layout-left.svg?react';
import ULinkExternalSvg from '../../assets/icons/untitled/link-external.svg?react';
import UMinimizeSvg from '../../assets/icons/untitled/minimize.svg?react';
import UMonitorSvg from '../../assets/icons/untitled/monitor.svg?react';
import UPhoneSvg from '../../assets/icons/untitled/phone.svg?react';
import UPinSvg from '../../assets/icons/untitled/pin.svg?react';
import USwitchHorizontalSvg from '../../assets/icons/untitled/switch-horizontal.svg?react';
import UTabletSvg from '../../assets/icons/untitled/tablet.svg?react';
import { createIcon } from './icon-base';

export const EyeIcon = createIcon(UEyeSvg, {
  name: 'EyeIcon',
  source: 'icons/untitled/eye.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const EyeOffIcon = createIcon(UEyeOffSvg, {
  name: 'EyeOffIcon',
  source: 'icons/untitled/eye-off.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PanelLeftIcon = createIcon(ULayoutLeftSvg, {
  name: 'PanelLeftIcon',
  source: 'icons/untitled/layout-left.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ElementsIcon = createIcon(ULayersTwoSvg, {
  name: 'ElementsIcon',
  source: 'icons/untitled/layers-two.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ExpandIcon = createIcon(UExpandSvg, {
  name: 'ExpandIcon',
  source: 'icons/untitled/expand.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const CompactIcon = createIcon(UMinimizeSvg, {
  name: 'CompactIcon',
  source: 'icons/untitled/minimize.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PinIcon = createIcon(UPinSvg, {
  name: 'PinIcon',
  source: 'icons/untitled/pin.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const CameraIcon = createIcon(UCameraSvg, {
  name: 'CameraIcon',
  source: 'icons/untitled/camera.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const CropIcon = createIcon(UCropSvg, {
  name: 'CropIcon',
  source: 'icons/untitled/crop.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ExternalLinkIcon = createIcon(ULinkExternalSvg, {
  name: 'ExternalLinkIcon',
  source: 'icons/untitled/link-external.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const HomeIcon = createIcon(UHomeSvg, {
  name: 'HomeIcon',
  source: 'icons/untitled/home.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const NewWorkspaceIcon = createIcon(NewWorkspaceSvg, {
  name: 'NewWorkspaceIcon',
  source: 'icons/new-workspace.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const SwitchWorkspaceIcon = createIcon(USwitchHorizontalSvg, {
  name: 'SwitchWorkspaceIcon',
  source: 'icons/untitled/switch-horizontal.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const MoveToWorkspaceIcon = createIcon(MoveToWorkspaceSvg, {
  name: 'MoveToWorkspaceIcon',
  source: 'icons/move-to-workspace.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const SharedLibraryIcon = createIcon(UBookOpenSvg, {
  name: 'SharedLibraryIcon',
  source: 'icons/untitled/book-open.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const SidebarIcon = createIcon(ULayoutLeftSvg, {
  name: 'SidebarIcon',
  source: 'icons/untitled/layout-left.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FullBreakpointIcon = createIcon(BreakpointFullSvg, {
  name: 'FullBreakpointIcon',
  source: 'icons/breakpoint-full.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const DesktopIcon = createIcon(UMonitorSvg, {
  name: 'DesktopIcon',
  source: 'icons/untitled/monitor.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const LaptopIcon = createIcon(ULaptopSvg, {
  name: 'LaptopIcon',
  source: 'icons/untitled/laptop.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const TabletIcon = createIcon(UTabletSvg, {
  name: 'TabletIcon',
  source: 'icons/untitled/tablet.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const MobileIcon = createIcon(UPhoneSvg, {
  name: 'MobileIcon',
  source: 'icons/untitled/phone.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FolderStackIcon = createIcon(FolderStackSvg, {
  name: 'FolderStackIcon',
  source: 'icons/old-icons/folder-stack.svg',
  kind: 'ui',
  defaultSize: 14,
});
export const SplitViewIcon = createIcon(UColumnsSvg, {
  name: 'SplitViewIcon',
  source: 'icons/untitled/columns.svg',
  kind: 'ui',
  defaultSize: 14,
});

/**
 * Where the workspace's panels are — the Layout menu's trigger.
 *
 * A frame with a header bar and a side column, which is the arrangement it
 * changes. Shares its artwork with `TemplateIcon` and is a separate export
 * because it means a different thing here; the two never appear together.
 *
 * Not `SidebarIcon` or `SplitViewIcon`: those are byte-identical artwork to
 * each other, and one of them is already the titlebar's sidebar toggle a few
 * buttons to the left of this one.
 */
export const PanelLayoutIcon = createIcon(PanelLayoutSvg, {
  name: 'PanelLayoutIcon',
  source: 'icons/template.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});

export const DragHandleIcon = createIcon(DragHandleSvg, {
  name: 'DragHandleIcon',
  source: 'icons/drag-handle.svg',
  kind: 'ui',
  defaultSize: 16,
});
