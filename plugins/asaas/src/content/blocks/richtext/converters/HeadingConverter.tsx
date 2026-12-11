import { JSXConverters } from '@payloadcms/richtext-lexical/react'
import { SerializedHeadingNode } from '@payloadcms/richtext-lexical'

export const headingConverter: JSXConverters<SerializedHeadingNode> = {
  heading: ({ node, nodesToJSX }) => {
    if (node.tag === 'h2') {
      const children = nodesToJSX({ nodes: node.children })

      // Extract plain text from child text nodes for the slug id —
      // nodesToJSX() returns React elements which cannot be .join()'d as strings.
      const plainText = node.children
        .map((child) => ('text' in child ? (child as { text: string }).text : ''))
        .join('')
      const id = plainText
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '')

      return <h2 id={id}>{children}</h2>
    } else {
      // Render children directly — do NOT .join('') React elements
      const children = nodesToJSX({ nodes: node.children })
      const Tag = node.tag
      return <Tag>{children}</Tag>
    }
  },
}
