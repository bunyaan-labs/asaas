import type { CollectionConfig } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'
import { AIConversations } from './AIConversations'
import { AIMessages } from './AIMessages'
import { AIChangeProposals } from './AIChangeProposals'
import { AIChannelLinks } from './AIChannelLinks'
import { AIPairingCodes } from './AIPairingCodes'
import { AIKnowledgeChunks } from './AIKnowledgeChunks'
import { AIUsage } from './AIUsage'
import { AISuggestions } from './AISuggestions'

export function aiCollections(options: ResolvedAIOptions): CollectionConfig[] {
  return [
    AIConversations(options),
    AIMessages(options),
    AIChangeProposals(options),
    AIChannelLinks(options),
    AIPairingCodes(options),
    AIKnowledgeChunks(options),
    AIUsage(options),
    AISuggestions(options),
  ]
}
