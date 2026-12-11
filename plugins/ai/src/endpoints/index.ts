import type { Endpoint } from 'payload'
import type { ResolvedAIOptions } from '../plugin/options'
import { chatEndpoint } from './chat'
import { proposalsEndpoint } from './proposals'
import { settingsTestEndpoint } from './settingsTest'
import { rewriteEndpoint } from './rewrite'
import { statusEndpoint } from './status'
import {
  getSuggestionsEndpoint,
  dismissSuggestionEndpoint,
  snoozeSuggestionEndpoint,
} from './suggestions'

/**
 * Returns the list of Payload endpoint configs for the AI plugin.
 * - POST /ai/chat            — streaming agent chat
 * - GET  /ai/proposals/:id   — proposal view
 * - POST /ai/settings/test   — provider probe
 * - POST /ai/rewrite         — text rewrite / shorten / translate
 * - GET  /ai/status          — lightweight ready-check for the launcher
 * - GET  /ai/suggestions     — computed suggestions for current user
 * - POST /ai/suggestions/:id/dismiss — mark suggestion dismissed
 * - POST /ai/suggestions/:id/snooze  — snooze suggestion (body: { until: 'day' | 'week' })
 */
export function aiEndpoints(_options: ResolvedAIOptions): Endpoint[] {
  return [
    chatEndpoint,
    proposalsEndpoint,
    settingsTestEndpoint,
    rewriteEndpoint,
    statusEndpoint,
    getSuggestionsEndpoint,
    dismissSuggestionEndpoint,
    snoozeSuggestionEndpoint,
  ]
}
