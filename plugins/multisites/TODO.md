# @bunyaan/payload-multisites — TODO

> **Status:** Production-ready (`v1.0.0`) — Hub-and-Spoke Fleet Control Plane for Payload CMS networks.

---

## Implementation Status

| Feature | Status | Description |
|---------|--------|-------------|
| Dual-Role Architecture | ✅ Done | `role: 'hub' | 'agent' | 'both'` |
| Health & Latency Monitoring | ✅ Done | Heartbeats, active probes, TLS certificate checks |
| Version & Drift Tracking | ✅ Done | Node, Next, React, Payload, dependencies |
| Security Posture Audits | ✅ Done | 13 checks, 0-100 weighted score |
| Incident Detectors | ✅ Done | 7 auto-wired detectors with deduplication |
| POST-Only Admin SSO | ✅ Done | 30-second signed tickets, email matching |
| Bilingual Admin UI | ✅ Done | EN LTR / AR RTL |
| Realtime Cloud Integration | ✅ Done | Live KPIs, presence, omnichannel alerts |
| Managed Bunyaan Hub | 🔲 Early Access | `hub.bunyaan.io` managed control plane |

---

## Remaining Work

### Managed Hub Service (External)
- [ ] Production deployment of `hub.bunyaan.io`
- [ ] Stripe billing integration for managed hub subscriptions
- [ ] Self-service website registration and pairing
- [ ] Managed hub documentation and onboarding flow

### Enhancements
- [ ] Bulk operations across multiple spokes
- [ ] Custom metric collectors via plugin API
- [ ] Additional security check modules
- [ ] Spoke grouping and tagging
- [ ] Scheduled maintenance windows

### Documentation
- [ ] Video walkthrough for hub setup
- [ ] Troubleshooting guide for common spoke connection issues
- [ ] Security hardening guide for production hubs

---

## Known Limitations

- SSO requires matching admin user email on both hub and spoke
- Realtime features require active Bunyaan Realtime Cloud subscription
- Spoke-to-spoke communication not supported (hub-mediated only)

---

## References

- **User Documentation:** `packages/create-asaas-app/template/docs/` (multisites section)
- **README:** Essential configuration and deployment options
