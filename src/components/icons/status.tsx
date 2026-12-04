import PendingCircleSvg from '../../assets/icons/old-icons/pending-circle.svg?react';
import UActivitySvg from '../../assets/icons/untitled/activity.svg?react';
import UBellSvg from '../../assets/icons/untitled/bell.svg?react';
import UCheckCircleSvg from '../../assets/icons/untitled/check-circle.svg?react';
import UClockRewindSvg from '../../assets/icons/untitled/clock-rewind.svg?react';
import UDataflowSvg from '../../assets/icons/untitled/dataflow.svg?react';
import UGraduationHatSvg from '../../assets/icons/untitled/graduation-hat.svg?react';
import UPuzzlePieceSvg from '../../assets/icons/untitled/puzzle-piece.svg?react';
import UShieldTickSvg from '../../assets/icons/untitled/shield-tick.svg?react';
import UXCircleSvg from '../../assets/icons/untitled/x-circle.svg?react';
import { createIcon } from './icon-base';

export const SuccessIcon = createIcon(UCheckCircleSvg, {
  name: 'SuccessIcon',
  source: 'icons/untitled/check-circle.svg',
  kind: 'ui',
  defaultSize: 20,
});
export const ErrorIcon = createIcon(UXCircleSvg, {
  name: 'ErrorIcon',
  source: 'icons/untitled/x-circle.svg',
  kind: 'ui',
  defaultSize: 20,
});
export const BellIcon = createIcon(UBellSvg, {
  name: 'BellIcon',
  source: 'icons/untitled/bell.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ActivityIcon = createIcon(UActivitySvg, {
  name: 'ActivityIcon',
  source: 'icons/untitled/activity.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const HistoryIcon = createIcon(UClockRewindSvg, {
  name: 'HistoryIcon',
  source: 'icons/untitled/clock-rewind.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ShieldCheckIcon = createIcon(UShieldTickSvg, {
  name: 'ShieldCheckIcon',
  source: 'icons/untitled/shield-tick.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PuzzleIcon = createIcon(UPuzzlePieceSvg, {
  name: 'PuzzleIcon',
  source: 'icons/untitled/puzzle-piece.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PlugIcon = createIcon(UDataflowSvg, {
  name: 'PlugIcon',
  source: 'icons/untitled/dataflow.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const GraduationCapIcon = createIcon(UGraduationHatSvg, {
  name: 'GraduationCapIcon',
  source: 'icons/untitled/graduation-hat.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PendingCircleIcon = createIcon(PendingCircleSvg, {
  name: 'PendingCircleIcon',
  source: 'icons/old-icons/pending-circle.svg',
  kind: 'ui',
  defaultSize: 20,
});
