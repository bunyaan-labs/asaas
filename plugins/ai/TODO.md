# @bunyaan/payload-ai — TODO

> Tracking remaining work, open decisions, and future improvements for the AI plugin.
> For detailed implementation specs, see `plans/ai-first-implementation-plan.md`.

---

## Implementation Status

| Phase | Status | Description |
|-------|--------|-------------|
| 0 · Scaffolding | ✅ Done | Plugin package, exports, skeleton |
| 1 · BYOM + Trust Core | ✅ Done | Providers, proposals, review queue |
| 2 · Agent + Copilot + Data Access + MCP | ✅ Done | Agent runtime, Copilot UI, data policies |
| 3 · Knowledge + Ecosystem Tools | ✅ Done | Knowledge base, domain tools |
| 4a · Deep Page Awareness | ✅ Done | PageContextV2, field explanations, highlighting |
| 4b · Charts | ✅ Done | ChartSpec, aggregation, ChartCard |
| 4c · Next-Best Actions | ✅ Done | Suggestions, signal detectors, chips |
| 5 · Scheduling | ✅ Done | Tasks, notifications, cancel/reschedule |
| 6 · Voice | 🔲 Next | Recorder, STT/TTS services, transcript echo |
| 7 · Channels | 🔲 Planned | WhatsApp, Telegram adapters, pairing |
| 8 · Hardening & Docs | 🔲 Planned | Rate limits, budgets, security tests |

---

## Phase 6: Voice

**Goal:** Add voice input/output to the Copilot.

### Deliverables
- [ ] `VoiceRecorder.tsx` — Browser audio recording component
- [ ] `/api/ai/transcribe` — STT endpoint
- [ ] `transcribe.service.ts` — Speech-to-text via configured STT slot
- [ ] `synthesize.service.ts` — Text-to-speech via configured TTS slot
- [ ] Transcript echo in Copilot UI
- [ ] Audio retention settings (`voice.retainAudio`)
- [ ] Tests for EN and AR voice input

### Exit Criteria
- EN and AR voice prompts produce correct transcripts and proposals in Chrome and Safari

---

## Phase 7: Channels

**Goal:** Enable AI interactions via WhatsApp and Telegram.

### Deliverables
- [ ] WhatsApp adapter (Meta Cloud API)
- [ ] Telegram adapter
- [ ] Pairing UI and services (`ai-channel-links`, `ai-pairing-codes`)
- [ ] Inbound message pipeline
- [ ] Button approvals for proposals
- [ ] 24-hour service window templates
- [ ] Custom channel registry in realtime plugin
- [ ] Chart fallback (text table, optional PNG via `satori`)

### Exit Criteria
- Full §14.1 scenario works end-to-end on real WhatsApp and Telegram test numbers
- High-risk proposals blocked on external channels

---

## Phase 8: Hardening & Docs

**Goal:** Production readiness, security, and documentation.

### Deliverables
- [ ] Rate limits (Redis sliding window, in-memory fallback)
- [ ] Budget enforcement (monthly token limits)
- [ ] Retention jobs (90-day message cleanup)
- [ ] Threat-model tests
- [ ] Security test suite
- [ ] README/docs updates
- [ ] AGENTS.md updates
- [ ] Demo walkthrough recording

### Exit Criteria
- Security test suite green
- Documentation reviewed
- Demo walkthrough recorded

---

## Open Decisions

| # | Decision | Options | Current Status |
|---|----------|---------|----------------|
| D1 | WhatsApp transport | Meta Cloud API / Twilio | Build both, Meta first |
| D2 | Default approval mode | Prefer draft / Prefer live / Ask | **Prefer draft** |
| D3 | Can editors use AI? | Admins only / Admins + editors | Admins + editors (limited by collection access) |
| D4 | External high-risk approvals | Never / With panel code | **Never** by default |
| D5 | Semantic search backend | Lexical / pgvector / JSON cosine | Lexical in v1, pgvector later |
| D6 | Hosting target for jobs | Persistent / Serverless | Support both |
| D7 | Audio retention | Off / N days | **Off** by default |
| D8 | Model-supplied chart data | Never / Allowed with badge | **Never** by default |
| D9 | Aggregation engine | Bounded scan / DB pushdown | Bounded scan in v1 |
| D10 | Capture unsaved form values | Off / Redacted on | **Redacted on** |
| D11 | Suggestion phrasing | Templates / fast slot rewrite | Templates first |
| D12 | Pin chart to dashboard | Out of scope / Phase 4 / Later | Later (needs saved-insight collection) |

---

## Future Improvements

### Performance
- [ ] pgvector integration for semantic search (when on Postgres)
- [ ] Native DB aggregation pushdown for large datasets
- [ ] Streaming chart data for large result sets

### Features
- [ ] Pin charts to dashboard
- [ ] Saved insights collection
- [ ] Multi-language knowledge base expansion
- [ ] Custom signal detector UI for admins
- [ ] Proposal templates for common operations

### Security
- [ ] Additional threat model scenarios
- [ ] Penetration testing
- [ ] SOC 2 compliance checklist

---

## QA Checkpoints

### After Phase 4 (Copilot Intelligence)
- [ ] E2E QA with Arabic + English
- [ ] Light + dark mode verification
- [ ] LTR + RTL layout testing
- [ ] Charts on products, posts, orders, reservations, reviews

### After Phase 7 (Channels)
- [ ] Real device testing (WhatsApp, Telegram)
- [ ] 24-hour window template verification
- [ ] Cross-timezone scheduling tests

### Before Production (Phase 8)
- [ ] Security test suite
- [ ] Load testing
- [ ] Failover scenarios
- [ ] Documentation review

---

## References

- **Implementation Plan:** `plans/ai-first-implementation-plan.md` (detailed specs)
- **User Documentation:** `packages/create-asaas-app/template/docs/7.0-ai-copilot-integration.md`
- **Knowledge Base Guide:** `packages/create-asaas-app/template/docs/7.1-ai-knowledge-base.md`
