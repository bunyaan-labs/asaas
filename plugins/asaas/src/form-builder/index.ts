/**
 * Form Builder Module
 *
 * Re-exports form builder configurations and components for use with
 * @payloadcms/plugin-form-builder.
 */

// Block configurations
export { FormBlock } from './blocks/config'
export { formLocales } from './blocks/config.locales'
export { formFields } from './blocks/fields'

// Form Field Components
export { Checkbox } from './blocks/Checkbox'
export { Country } from './blocks/Country'
export { Email } from './blocks/Email'
export { Message } from './blocks/Message'
export { Number } from './blocks/Number'
export { Select } from './blocks/Select'
export { State } from './blocks/State'
export { Text } from './blocks/Text'
export { Textarea } from './blocks/Textarea'
export { Error } from './blocks/Error'
export { Width } from './blocks/Width'

// Form Component (renders form with all fields)
export { FormBlock as FormBlockComponent, type FormBlockType } from './blocks/Component'
