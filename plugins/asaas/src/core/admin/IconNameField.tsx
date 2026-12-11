'use client'

import React from 'react'
import { withCondition } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import { iconFieldLocales } from '../fields/fields.locales'
import {
  PasteTextFieldBase,
  readTextFromClipboard,
  type PasteStatus,
  type ReadClipboardTextResult,
} from './PasteTextField'

/**
 * Normalizes icon text copied from lucide.dev or React snippets (plain kebab-case,
 * PascalCase, JSX like `<ArrowRight />`, or `import { ArrowRight } from 'lucide-react'`).
 */
export function normalizePastedIconName(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  const importMatch = trimmed.match(/import\s*\{([^}]+)\}/)
  if (importMatch?.[1]) {
    const firstSpecifier = importMatch[1].split(',')[0]?.trim() || ''
    const importedName = firstSpecifier.split(/\s+as\s+/i)[0]?.trim()
    if (importedName && /^[A-Za-z][A-Za-z0-9-]*$/.test(importedName)) {
      return importedName
    }
  }

  const jsxMatch = trimmed.match(/^<\s*([A-Za-z][A-Za-z0-9-]*)(?:[\s/>]|$)/)
  if (jsxMatch?.[1]) {
    return jsxMatch[1]
  }

  return trimmed.replace(/^['"`]+|['"`]+$/g, '').trim()
}

export interface PasteIconNameResult extends ReadClipboardTextResult {
  status: PasteStatus
}

/**
 * Reads and normalizes a Lucide icon identifier from a Clipboard-like interface.
 */
export async function readNormalizedIconFromClipboard(
  clipboard: Pick<Clipboard, 'readText'> | undefined,
): Promise<PasteIconNameResult> {
  return readTextFromClipboard(clipboard, normalizePastedIconName)
}

/**
 * Payload CMS v3 custom client field for Lucide icon names with an inline
 * clipboard paste button at the end of the text input.
 */
const IconNameFieldComponent: TextFieldClientComponent = (props) => {
  return (
    <PasteTextFieldBase
      fieldProps={props}
      transformPastedText={normalizePastedIconName}
      defaultPlaceholder={iconFieldLocales.placeholderIconName}
      messages={iconFieldLocales}
      fieldClassName="asaas-icon-name-field"
      wrapperClassName="asaas-icon-name-input-wrap"
      buttonClassName="asaas-icon-name-paste-btn"
    />
  )
}

export const IconNameField = withCondition(IconNameFieldComponent)
export default IconNameField
