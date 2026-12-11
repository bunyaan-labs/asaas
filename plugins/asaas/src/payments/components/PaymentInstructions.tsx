import React from 'react'

export interface PaymentInstructionsProps {
  data?: any
}

export const PaymentInstructions: React.FC<PaymentInstructionsProps> = ({ data }) => {
  if (!data) return null

  if (typeof data === 'string') {
    return <p className="whitespace-pre-wrap">{data}</p>
  }

  if (React.isValidElement(data)) {
    return data
  }

  // If it's a Lexical rich text object, render simple text nodes
  if (data?.root?.children && Array.isArray(data.root.children)) {
    return (
      <div className="space-y-2">
        {data.root.children.map((child: any, i: number) => {
          const text = child.children?.map((c: any) => c.text || '').join('') || child.text || ''
          return text ? <p key={i}>{text}</p> : null
        })}
      </div>
    )
  }

  return null
}
