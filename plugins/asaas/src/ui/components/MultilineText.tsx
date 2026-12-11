import React from 'react'

/**
 * Props for the MultilineText component.
 * Extends standard HTML attributes to support props like `dir`, `style`, `onClick`, etc.
 */
export interface MultilineTextProps extends React.HTMLAttributes<HTMLElement> {
  /**
   * The text content containing potential newlines (\n) to be rendered.
   * If null, undefined, or empty, the component will render nothing.
   */
  text?: string | null
  /**
   * The HTML tag or React component to wrap the rendered text with.
   * Defaults to 'div'.
   */
  element?: React.ElementType
}

/**
 * A utility component that renders a multiline string (e.g., from a Payload CMS textarea field)
 * by splitting it by newline characters (\n) and inserting `<br />` elements.
 * This preserves line breaks typed in the admin panel while maintaining exact styling.
 *
 * @example
 * ```tsx
 * <MultilineText
 *   element="p"
 *   text={blockDescription}
 *   className="text-lg text-secondary"
 * />
 * ```
 */

export const MultilineText: React.FC<MultilineTextProps> = ({
  text,
  className = '',
  element: Element = 'div',
  style,
  ...props
}) => {
  if (!text) return null

  const lines = text.split(/\r?\n/)
  const mergedClassName = ['whitespace-pre-wrap', className].filter(Boolean).join(' ')

  return (
    <Element className={mergedClassName} style={{ whiteSpace: 'pre-wrap', ...style }} {...props}>
      {lines.map((line, index) => (
        <React.Fragment key={index}>
          {line}
          {index < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </Element>
  )
}
