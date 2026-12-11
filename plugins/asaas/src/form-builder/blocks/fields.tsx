import { Checkbox } from './Checkbox'
import { Country } from './Country'
import { Date } from './Date'
import { Email } from './Email'
import { Message } from './Message'
import { Number } from './Number'
import { Radio } from './Radio'
import { Select } from './Select'
import { State } from './State'
import { Text } from './Text'
import { Textarea } from './Textarea'

import type React from 'react'

export const formFields: Record<string, React.FC<any>> = {
  checkbox: Checkbox,
  country: Country,
  date: Date,
  email: Email,
  message: Message,
  number: Number,
  radio: Radio,
  select: Select,
  state: State,
  text: Text,
  textarea: Textarea,
}
