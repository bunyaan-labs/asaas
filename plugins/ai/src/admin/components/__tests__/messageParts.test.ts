import { describe, it, expect } from 'vitest'
import { partitionAssistantParts } from '../messageParts'

describe('partitionAssistantParts', () => {
  it('extracts proposalIds and revisedProposalIds from core_reviseProposal tool outputs', () => {
    const parts = [
      {
        type: 'tool-core_reviseProposal',
        toolCallId: 'call-1',
        state: 'output-available',
        output: {
          ok: true,
          id: 'prop-123',
          shortId: 'REV1',
          allowedModes: ['live', 'staged'],
          revisionSummary: 'Updated headline and body',
        },
      },
      {
        type: 'text',
        text: 'I updated the proposal for you.',
      },
    ]

    const result = partitionAssistantParts(parts)
    expect(result.proposalIds).toEqual(['prop-123'])
    expect(result.revisedProposalIds).toEqual(['prop-123'])
    expect(result.answerTexts).toEqual(['I updated the proposal for you.'])
  })

  it('does not add failed core_reviseProposal calls to revisedProposalIds', () => {
    const parts = [
      {
        type: 'tool-core_reviseProposal',
        toolCallId: 'call-fail',
        state: 'output-available',
        output: {
          ok: false,
          id: 'prop-123',
          error: 'No values changed',
        },
      },
      {
        type: 'text',
        text: 'Could not revise.',
      },
    ]

    const result = partitionAssistantParts(parts)
    expect(result.revisedProposalIds).toEqual([])
  })
})
