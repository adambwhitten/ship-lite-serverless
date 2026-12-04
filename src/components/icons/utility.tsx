import BranchEndSvg from '../../assets/icons/git-branch-end.svg?react';
import BranchHorizontalSvg from '../../assets/icons/git-branch-horizontal.svg?react';
import BranchMainSvg from '../../assets/icons/git-branch-main.svg?react';
import BranchMainNoneSvg from '../../assets/icons/git-branch-main-none.svg?react';
import BranchMidSvg from '../../assets/icons/git-branch-mid.svg?react';
import PauseSvg from '../../assets/icons/old-icons/pause.svg?react';
import UCpuChipSvg from '../../assets/icons/untitled/cpu-chip.svg?react';
import UDownloadSvg from '../../assets/icons/untitled/download.svg?react';
import UFlipBackwardSvg from '../../assets/icons/untitled/flip-backward.svg?react';
import UFlipForwardSvg from '../../assets/icons/untitled/flip-forward.svg?react';
import UGitBranchSvg from '../../assets/icons/untitled/git-branch.svg?react';
import UGitPullRequestSvg from '../../assets/icons/untitled/git-pull-request.svg?react';
import UGlobeSvg from '../../assets/icons/untitled/globe.svg?react';
import UHelpCircleSvg from '../../assets/icons/untitled/help-circle.svg?react';
import ULayersThreeSvg from '../../assets/icons/untitled/layers-three.svg?react';
import ULayoutAltSvg from '../../assets/icons/untitled/layout-alt.svg?react';
import ULogInSvg from '../../assets/icons/untitled/log-in.svg?react';
import UPackageSvg from '../../assets/icons/untitled/package.svg?react';
import UPlaySvg from '../../assets/icons/untitled/play.svg?react';
import UPlusSvg from '../../assets/icons/untitled/plus.svg?react';
import UPlusSquareSvg from '../../assets/icons/untitled/plus-square.svg?react';
import USettingsSvg from '../../assets/icons/untitled/settings.svg?react';
import USkipBackSvg from '../../assets/icons/untitled/skip-back.svg?react';
import USkipForwardSvg from '../../assets/icons/untitled/skip-forward.svg?react';
import UStarsSvg from '../../assets/icons/untitled/stars.svg?react';
import UUploadSvg from '../../assets/icons/untitled/upload.svg?react';
import UUsersSvg from '../../assets/icons/untitled/users.svg?react';
import UZapSvg from '../../assets/icons/untitled/zap.svg?react';
import { createIcon } from './icon-base';

export const LoginIcon = createIcon(ULogInSvg, {
  name: 'LoginIcon',
  source: 'icons/untitled/log-in.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const AddIcon = createIcon(UPlusSquareSvg, {
  name: 'AddIcon',
  source: 'icons/untitled/plus-square.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PlusIcon = createIcon(UPlusSvg, {
  name: 'PlusIcon',
  source: 'icons/untitled/plus.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PullIcon = createIcon(UDownloadSvg, {
  name: 'PullIcon',
  source: 'icons/untitled/download.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const PushIcon = createIcon(UUploadSvg, {
  name: 'PushIcon',
  source: 'icons/untitled/upload.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const BranchIcon = createIcon(UGitBranchSvg, {
  name: 'BranchIcon',
  source: 'icons/untitled/git-branch.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const GitBranchEndIcon = createIcon(BranchEndSvg, {
  name: 'GitBranchEndIcon',
  source: 'icons/git-branch-end.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
  strokeWidth: '1px',
});
export const GitBranchHorizontalIcon = createIcon(BranchHorizontalSvg, {
  name: 'GitBranchHorizontalIcon',
  source: 'icons/git-branch-horizontal.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
  strokeWidth: '1px',
});
export const GitBranchMainIcon = createIcon(BranchMainSvg, {
  name: 'GitBranchMainIcon',
  source: 'icons/git-branch-main.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
  strokeWidth: '1px',
});
export const GitBranchMainNoneIcon = createIcon(BranchMainNoneSvg, {
  name: 'GitBranchMainNoneIcon',
  source: 'icons/git-branch-main-none.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
  strokeWidth: '1px',
});
export const GitBranchMidIcon = createIcon(BranchMidSvg, {
  name: 'GitBranchMidIcon',
  source: 'icons/git-branch-mid.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
  strokeWidth: '1px',
});
export const PullRequestIcon = createIcon(UGitPullRequestSvg, {
  name: 'PullRequestIcon',
  source: 'icons/untitled/git-pull-request.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const SettingsIcon = createIcon(USettingsSvg, {
  name: 'SettingsIcon',
  source: 'icons/untitled/settings.svg',
  kind: 'ui',
  defaultSize: 18,
});
export const GlobeIcon = createIcon(UGlobeSvg, {
  name: 'GlobeIcon',
  source: 'icons/untitled/globe.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ZapIcon = createIcon(UZapSvg, {
  name: 'ZapIcon',
  source: 'icons/untitled/zap.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const AgentsIcon = createIcon(UStarsSvg, {
  name: 'AgentsIcon',
  source: 'icons/untitled/stars.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const HelpIcon = createIcon(UHelpCircleSvg, {
  name: 'HelpIcon',
  source: 'icons/untitled/help-circle.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const UndoIcon = createIcon(UFlipBackwardSvg, {
  name: 'UndoIcon',
  source: 'icons/untitled/flip-backward.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const RedoIcon = createIcon(UFlipForwardSvg, {
  name: 'RedoIcon',
  source: 'icons/untitled/flip-forward.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const LayersIcon = createIcon(ULayersThreeSvg, {
  name: 'LayersIcon',
  source: 'icons/untitled/layers-three.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const TemplateIcon = createIcon(ULayoutAltSvg, {
  name: 'TemplateIcon',
  source: 'icons/untitled/layout-alt.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const GenericAgentIcon = createIcon(UCpuChipSvg, {
  name: 'GenericAgentIcon',
  source: 'icons/untitled/cpu-chip.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const CollaboratorsIcon = createIcon(UUsersSvg, {
  name: 'CollaboratorsIcon',
  source: 'icons/untitled/users.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const PackageIcon = createIcon(UPackageSvg, {
  name: 'PackageIcon',
  source: 'icons/untitled/package.svg',
  kind: 'ui',
  defaultSize: 32,
});
export const PlayIcon = createIcon(UPlaySvg, {
  name: 'PlayIcon',
  source: 'icons/untitled/play.svg',
  kind: 'ui',
  defaultSize: 12,
});
export const PauseIcon = createIcon(PauseSvg, {
  name: 'PauseIcon',
  source: 'icons/old-icons/pause.svg',
  kind: 'ui',
  defaultSize: 12,
});
export const SkipNextIcon = createIcon(USkipForwardSvg, {
  name: 'SkipNextIcon',
  source: 'icons/untitled/skip-forward.svg',
  kind: 'ui',
  defaultSize: 12,
});
export const SkipPreviousIcon = createIcon(USkipBackSvg, {
  name: 'SkipPreviousIcon',
  source: 'icons/untitled/skip-back.svg',
  kind: 'ui',
  defaultSize: 12,
});
