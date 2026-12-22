'use client'

export {
  FrontendEditProvider,
  useFrontendEdit,
  useBlockPreviewOverrides,
  useBlockPreviewProps,
} from './FrontendEdit.provider'
export { FrontendEditToolbar } from './components/FrontendEditToolbar'
export { EditableText } from './components/EditableText'
export { EditableImage } from './components/EditableImage'
export {
  EmptyImagePlaceholder,
  type EmptyImagePlaceholderProps,
} from './components/EmptyImagePlaceholder'
export { EditableBackground } from './components/EditableBackground'
export { BlockControls, type BlockControlsProps } from './components/BlockControls'
export {
  BlockSettingsButton,
  type BlockSettingsButtonProps,
} from './components/BlockSettingsButton'
export { BlockSettingsPopup, type BlockSettingsPopupProps } from './components/BlockSettingsPopup'
export { useLocale, detectClientLocale } from './utils/useLocale'
export {
  resolveMediaUrl,
  resolveMediaAlt,
  resolveMediaDimensions,
  isSvgMedia,
  isValidImageUrl,
  sanitizeImageUrl,
  EMPTY_IMAGE_SVG_DATA_URI,
  type MediaValue,
} from './utils/media'
export {
  useIsEditMode,
  shouldRenderInEditMode,
  editModePlaceholderProps,
} from './utils/editModeHelpers'
export {
  setNestedPreviewValue,
  applyBlockPreviewOverrides,
  findFieldSchemaByName,
  coercePreviewFieldValue,
  isDebouncedPreviewFieldType,
} from './utils/blockPreview'
export * from './components'
