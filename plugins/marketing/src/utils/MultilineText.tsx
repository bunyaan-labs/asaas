'use client'

import React from 'react'

export interface MultilineTextProps {
  text?: string | null
  element?: keyof React.JSX.IntrinsicElements | React.ComponentType<any>
  className?: string
}

export function MultilineText({
  text,
  element: Element = 'p',
  className = '',
}: MultilineTextProps) {
  if (!text) return null
  const lines = text.split('\n')

  return (
    <Element className={className}>
      {lines.map((line, index) => (
        <React.Fragment key={index}>
          {line}
          {index < lines.length - 1 && <br />}
        </React.Fragment>
      ))}
    </Element>
  )
}

export default MultilineText
