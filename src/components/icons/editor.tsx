import ElementCodeBlockSvg from '../../assets/icons/element-code-block.svg?react';
import MoveToFolderSvg from '../../assets/icons/move-to-folder.svg?react';
import ColorPickerSvg from '../../assets/icons/color-picker.svg?react';
import VariablesSvg from '../../assets/icons/variables.svg?react';
import ElementBodySvg from '../../assets/icons/element-body.svg?react';
import ElementButtonSvg from '../../assets/icons/element-button.svg?react';
import ElementDivSvg from '../../assets/icons/element-div.svg?react';
import ElementFooterSvg from '../../assets/icons/element-footer.svg?react';
import ElementHeadingSvg from '../../assets/icons/element-heading.svg?react';
import ElementHeading1Svg from '../../assets/icons/element-heading1.svg?react';
import ElementHeading2Svg from '../../assets/icons/element-heading2.svg?react';
import ElementHeading3Svg from '../../assets/icons/element-heading3.svg?react';
import ElementHeadSvg from '../../assets/icons/element-head.svg?react';
import ElementLinkSvg from '../../assets/icons/element-link.svg?react';
import ElementListSvg from '../../assets/icons/element-list.svg?react';
import ElementMainSvg from '../../assets/icons/element-main.svg?react';
import ElementNavSvg from '../../assets/icons/element-nav.svg?react';
import ElementParagraphSvg from '../../assets/icons/paragraph.svg?react';
import ElementSectionSvg from '../../assets/icons/element-section.svg?react';
import NestRuleSvg from '../../assets/icons/old-icons/nest-rule.svg?react';
import ScrubHorizontalSvg from '../../assets/icons/old-icons/scrub-horizontal.svg?react';
import UClipboardSvg from '../../assets/icons/untitled/clipboard.svg?react';
import UCodeSvg from '../../assets/icons/untitled/code.svg?react';
import UCopySvg from '../../assets/icons/untitled/copy.svg?react';
import UDownloadSvg from '../../assets/icons/untitled/download.svg?react';
import UDuplicateSvg from '../../assets/icons/untitled/duplicate.svg?react';
import UEditSvg from '../../assets/icons/untitled/edit.svg?react';
import UEditFieldSvg from '../../assets/icons/untitled/edit-field.svg?react';
import UFileSvg from '../../assets/icons/untitled/file.svg?react';
import UFileTextSvg from '../../assets/icons/untitled/file-text.svg?react';
import UFolderSvg from '../../assets/icons/untitled/folder.svg?react';
import UFolderPlusSvg from '../../assets/icons/untitled/folder-plus.svg?react';
import UImageSvg from '../../assets/icons/untitled/image.svg?react';
import UImageUpSvg from '../../assets/icons/untitled/image-up.svg?react';
import UMessageTextSquareSvg from '../../assets/icons/untitled/message-text-square.svg?react';
import URefreshSvg from '../../assets/icons/untitled/refresh.svg?react';
import USaveSvg from '../../assets/icons/untitled/save.svg?react';
import UScissorsSvg from '../../assets/icons/untitled/scissors.svg?react';
import UTerminalSquareSvg from '../../assets/icons/untitled/terminal-square.svg?react';
import UTrashSvg from '../../assets/icons/untitled/trash.svg?react';
import UUploadSvg from '../../assets/icons/untitled/upload.svg?react';
import { createIcon } from './icon-base';

export const CodeIcon = createIcon(UCodeSvg, {
  name: 'CodeIcon',
  source: 'icons/untitled/code.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ElementCodeBlockIcon = createIcon(ElementCodeBlockSvg, {
  name: 'ElementCodeBlockIcon',
  source: 'icons/element-code-block.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const TerminalIcon = createIcon(UTerminalSquareSvg, {
  name: 'TerminalIcon',
  source: 'icons/untitled/terminal-square.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const EditIcon = createIcon(UEditSvg, {
  name: 'EditIcon',
  source: 'icons/untitled/edit.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const EditFieldIcon = createIcon(UEditFieldSvg, {
  name: 'EditFieldIcon',
  source: 'icons/untitled/edit-field.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FileIcon = createIcon(UFileSvg, {
  name: 'FileIcon',
  source: 'icons/untitled/file.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FileTextIcon = createIcon(UFileTextSvg, {
  name: 'FileTextIcon',
  source: 'icons/untitled/file-text.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FolderIcon = createIcon(UFolderSvg, {
  name: 'FolderIcon',
  source: 'icons/untitled/folder.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FolderOpenIcon = createIcon(UFolderSvg, {
  name: 'FolderOpenIcon',
  source: 'icons/untitled/folder.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const FolderPlusIcon = createIcon(UFolderPlusSvg, {
  name: 'FolderPlusIcon',
  source: 'icons/untitled/folder-plus.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const MoveToFolderIcon = createIcon(MoveToFolderSvg, {
  name: 'MoveToFolderIcon',
  source: 'icons/move-to-folder.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const TrashIcon = createIcon(UTrashSvg, {
  name: 'TrashIcon',
  source: 'icons/untitled/trash.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const UploadIcon = createIcon(UUploadSvg, {
  name: 'UploadIcon',
  source: 'icons/untitled/upload.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const DownloadIcon = createIcon(UDownloadSvg, {
  name: 'DownloadIcon',
  source: 'icons/untitled/download.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const CopyIcon = createIcon(UCopySvg, {
  name: 'CopyIcon',
  source: 'icons/untitled/copy.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const CutIcon = createIcon(UScissorsSvg, {
  name: 'CutIcon',
  source: 'icons/untitled/scissors.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const ColorPickerIcon = createIcon(ColorPickerSvg, {
  name: 'ColorPickerIcon',
  source: 'icons/color-picker.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const DuplicateIcon = createIcon(UDuplicateSvg, {
  name: 'DuplicateIcon',
  source: 'icons/untitled/duplicate.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const ResetIcon = createIcon(URefreshSvg, {
  name: 'ResetIcon',
  source: 'icons/untitled/refresh.svg',
  kind: 'ui',
  defaultSize: 14,
  compact: true,
});
export const ImageIcon = createIcon(UImageSvg, {
  name: 'ImageIcon',
  source: 'icons/untitled/image.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const ImageUploadIcon = createIcon(UImageUpSvg, {
  name: 'ImageUploadIcon',
  source: 'icons/untitled/image-up.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const VariablesIcon = createIcon(VariablesSvg, {
  name: 'VariablesIcon',
  source: 'icons/variables.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementBodyIcon = createIcon(ElementBodySvg, {
  name: 'ElementBodyIcon',
  source: 'icons/element-body.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementButtonIcon = createIcon(ElementButtonSvg, {
  name: 'ElementButtonIcon',
  source: 'icons/element-button.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementDivIcon = createIcon(ElementDivSvg, {
  name: 'ElementDivIcon',
  source: 'icons/element-div.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementFooterIcon = createIcon(ElementFooterSvg, {
  name: 'ElementFooterIcon',
  source: 'icons/element-footer.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementHeadingIcon = createIcon(ElementHeadingSvg, {
  name: 'ElementHeadingIcon',
  source: 'icons/element-heading.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementHeading1Icon = createIcon(ElementHeading1Svg, {
  name: 'ElementHeading1Icon',
  source: 'icons/element-heading1.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementHeading2Icon = createIcon(ElementHeading2Svg, {
  name: 'ElementHeading2Icon',
  source: 'icons/element-heading2.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementHeading3Icon = createIcon(ElementHeading3Svg, {
  name: 'ElementHeading3Icon',
  source: 'icons/element-heading3.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementHeadIcon = createIcon(ElementHeadSvg, {
  name: 'ElementHeadIcon',
  source: 'icons/element-head.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementLinkIcon = createIcon(ElementLinkSvg, {
  name: 'ElementLinkIcon',
  source: 'icons/element-link.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementListIcon = createIcon(ElementListSvg, {
  name: 'ElementListIcon',
  source: 'icons/element-list.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementMainIcon = createIcon(ElementMainSvg, {
  name: 'ElementMainIcon',
  source: 'icons/element-main.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementNavIcon = createIcon(ElementNavSvg, {
  name: 'ElementNavIcon',
  source: 'icons/element-nav.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementParagraphIcon = createIcon(ElementParagraphSvg, {
  name: 'ElementParagraphIcon',
  source: 'icons/paragraph.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const ElementSectionIcon = createIcon(ElementSectionSvg, {
  name: 'ElementSectionIcon',
  source: 'icons/element-section.svg',
  kind: 'ui',
  defaultSize: 16,
  strokeWidth: '1px',
});
export const SaveIcon = createIcon(USaveSvg, {
  name: 'SaveIcon',
  source: 'icons/untitled/save.svg',
  kind: 'ui',
  defaultSize: 16,
});
export const NestRuleIcon = createIcon(NestRuleSvg, {
  name: 'NestRuleIcon',
  source: 'icons/old-icons/nest-rule.svg',
  kind: 'ui',
  defaultSize: 11,
});
export const ScrubHorizontalIcon = createIcon(ScrubHorizontalSvg, {
  name: 'ScrubHorizontalIcon',
  source: 'icons/old-icons/scrub-horizontal.svg',
  kind: 'ui',
  defaultSize: 12,
});
export const PasteIcon = createIcon(UClipboardSvg, {
  name: 'PasteIcon',
  source: 'icons/untitled/clipboard.svg',
  kind: 'ui',
  defaultSize: 14,
});

export const CommentIcon = createIcon(UMessageTextSquareSvg, {
  name: 'CommentIcon',
  source: 'icons/untitled/message-text-square.svg',
  kind: 'ui',
  defaultSize: 16,
});
