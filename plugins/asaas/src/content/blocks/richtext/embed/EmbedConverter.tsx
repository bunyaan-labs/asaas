import React from 'react'
import { EmbedClient } from './EmbedClient'

interface EmbedNode {
  fields: {
    embedType: string
    url?: string
    iframeCode?: string
    googleMapsEmbed?: string
    caption?: string
    aspectRatio?: '16:9' | '4:3' | '1:1' | '9:16' | 'auto'
    maxWidth?: 'full' | 'large' | 'medium' | 'small'
    alignment?: 'left' | 'center' | 'right'
  }
}

/**
 * Server-side converter for embed blocks.
 * This function runs on the server as part of Payload's lexical-to-JSX pipeline
 * and returns a reference to the client component that handles DOMPurify sanitization.
 */
export const EmbedConverter = ({ node }: { node: EmbedNode }) => {
  return <EmbedClient {...node.fields} />
}
