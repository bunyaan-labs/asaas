/**
 * Custom Payload CMS Field Generators & Validations
 *
 * Provided by @bunyaan/asaas/fields so host applications and developers
 * do not need to install or redefine custom schema fields.
 */

// Polymorphic Action Button & Link Fields
export {
  buttonField,
  resolveButtonFieldProps,
  type ButtonVariant,
  type ButtonFieldVariant,
  type ButtonFieldSize,
  type ButtonFieldValue,
  type ButtonFieldDefaults,
  type ResolvedButtonFieldProps,
} from '../../core/fields/button.field'
export { link } from '../../core/fields/link.field'
export { linkGroup } from '../../core/fields/linkGroup'

// Color, Icon & Taxonomy Fields
export {
  colourPickerField,
  type ColourPickerFieldOptions,
} from '../../core/fields/colourPicker.field'
export { iconField, type IconFieldOptions } from '../../core/fields/icon.field'
export {
  pasteTextField,
  PASTE_TEXT_FIELD_COMPONENT,
  type PasteTextFieldOptions,
} from '../../core/fields/pasteText.field'
export {
  categoryField,
  categoryFieldWithRoot,
  createRootSlugFilter,
  type CategoryFieldArgs,
  tagField,
  type TagFieldArgs,
  type TagItem,
} from '@bunyaan/payload-categorization'
export { editableImageField } from '@bunyaan/payload-frontend-editor'

// Internationalization & Geo Fields
export {
  countryField,
  countryFieldOptions,
  type CountryFieldOptions,
} from '../../core/fields/country.field'
export { currencyField, type CurrencyFieldOptions } from '../../core/fields/currency.field'
export {
  payableFields,
  currencyPricingFields,
  buildCurrencyTriadForceSelect,
  canWriteMoneyField,
  moneyFieldAccess,
  type PayableFieldsOptions,
  type CurrencyPricingFieldsOptions,
} from '../../payments/fields/payableFields'

// Number & Bound Validators
export {
  validateNonNegativeNumber,
  validatePositiveNumber,
  validateNumberBounds,
  validateTextLength,
} from '../../core'
export { validateUsernameField } from '../../accounts/utils/forbiddenUsernames'

// SEO & Meta Field Generators
export { seoField, seoTab, seoFields, type SeoFieldOptions } from './seo.field'
export {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'

// Hierarchical & Nested Docs Fields
export {
  parentField,
  breadcrumbsField,
  type ParentFieldOptions,
  type BreadcrumbsFieldOptions,
} from './nestedDocs.field'

// Form & Contact Fields
export {
  phoneField,
  telephoneField,
  TelephoneField,
  type PhoneFieldOptions,
  type PhoneFieldConfig,
} from '../../core/fields/phone.field'
export {
  validatePhoneNumber,
  formatPhoneNumber,
  getPhoneInfo,
  isPhoneTypeMatching,
  type PhoneTypeFilter,
  type PhoneInfo,
  type ValidatePhoneOptions,
  type ValidatePhoneCustomErrors,
} from '../../core/fields/phoneValidation'

// Relational Media Preview UI Field
export {
  relationalMediaPreviewField,
  type RelationalMediaPreviewFieldOptions,
} from './relationalMediaPreview.field'
