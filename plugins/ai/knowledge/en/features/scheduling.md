# Scheduling Changes

Schedule proposals to apply at a future time instead of immediately.

## How to Schedule

Add a time to your request:

- "Increase the price to £24 **at 10 PM tonight**"
- "Publish this post **tomorrow at 9 AM**"
- "Update all sale prices **on Friday at midnight**"
- "Change the banner text **in 2 hours**"

The Copilot converts your natural language time to a specific timestamp.

## Confirmation

Before scheduling, you'll see the exact time:

> "Scheduled for **Wed 6 Oct 2026, 22:00 (Europe/London)**"

If the time looks wrong, reject and try again with a clearer time description.

## Approval Options

When a proposal has a scheduled time, you can:

- **Apply at [time]** — Schedule it for the specified time
- **Apply now** — Apply immediately instead
- **Save as draft** — Save without scheduling
- **Reject** — Discard the proposal

## Reminders

You'll receive a reminder **15 minutes before** the scheduled time:

> "⏳ In 15 min: Organic Honey £20.00 → £24.00"

This gives you a chance to cancel if needed.

## Status Updates

After scheduling, you'll receive notifications:

| Event | Notification |
|-------|-------------|
| Scheduled | "🕒 Scheduled for 22:00. Reply CANCEL to cancel." |
| Reminder | "⏳ In 15 min: ..." |
| Started | "⚙️ Applying now..." |
| Completed | "✅ Done — ... Reply UNDO within 7 days to revert." |
| Failed | "❌ Failed: [reason]" |

## Cancel a Scheduled Change

Before the scheduled time:

- Say "Cancel the scheduled price change"
- Or find the proposal in the AI Review Queue and click Cancel

The change won't apply and you'll receive confirmation.

## Reschedule

To change the time:

- "Reschedule the price change to 11 PM instead"
- Or cancel and create a new scheduled proposal

## Limits

- Maximum scheduling horizon: **90 days** ahead (configurable)
- Minimum: **1 minute** in the future
- Precision: Changes apply within about 1 minute of scheduled time

## What Happens at the Scheduled Time

1. The system checks if you still have permission
2. Staleness check ensures data hasn't changed
3. The change applies automatically
4. You receive a completion notification
5. Undo is available for 7 days (default)

## If Something Goes Wrong

If the change can't apply at the scheduled time:

- **Stale data** — Someone edited the document; you'll be asked to re-confirm
- **Permission revoked** — Your access was removed; change fails safely
- **System error** — Automatic retry, then failure notification with details

## Examples

### Price Change Tonight
"Set Organic Honey price to £24 at 10 PM"
→ Proposal created → Approve "Apply at 22:00" → Reminder at 21:45 → Applied at 22:00

### Publish Tomorrow
"Publish the Black Friday post tomorrow at 6 AM"
→ Post stays draft → Publishes automatically at 6 AM

### Sale Pricing
"Reduce all Electronics prices by 20% on Friday at midnight"
→ Bulk proposal → Scheduled → All prices update at midnight Friday
