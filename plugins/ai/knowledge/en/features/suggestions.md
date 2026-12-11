# Suggestions & Next Actions

The Copilot proactively suggests relevant actions based on context and your data.

## Follow-Up Chips

After the Copilot responds, you may see action chips like:

- "Save as draft"
- "Chart sales for last 30 days"
- "Translate to Arabic"
- "View in Bulk Editor"

Click a chip to run that action — it sends the prompt automatically.

Chips appear only under the **latest** message and are context-aware based on:
- What you just asked
- The current page you're viewing
- Recent tool results

## Suggested For You

When you open an empty Copilot panel or start a new chat, you may see a "Suggested for you" section with proactive insights:

### What Gets Suggested

- **Proposals awaiting approval** — Changes you haven't reviewed yet
- **Stale drafts** — AI-created content not reviewed for 3+ days
- **Scheduled proposals** — Upcoming changes in the next 24 hours
- **Low stock alerts** — Products below their threshold
- **Pending reviews** — Customer reviews awaiting response
- **Missing content** — Posts without SEO meta, products without images

### Suggestion Cards

Each suggestion shows:
- **Severity dot** — Info (blue), Warning (yellow), Critical (red)
- **Title** — What needs attention
- **Sample** — Example items (e.g., "Organic Honey, Sidr Honey +3")

### Actions on Suggestions

- **Ask AI** — Opens a chat with a relevant prompt
- **Open** — Navigates to the relevant admin page
- **Snooze** — Hide for 1 day or 1 week
- **Dismiss** — Hide until the situation changes

### Page-Aware Suggestions

Suggestions are filtered by the page you're viewing:
- On the Products list → See product-related suggestions
- On the Orders page → See order-related suggestions
- On Dashboard → See most important suggestions across all areas

## Dashboard Widget

The "AI Suggested Actions" dashboard widget shows your top suggestions at a glance. Click any suggestion to take action.

## How Suggestions Work

Suggestions come from **signal detectors** that run as your user:
- They only see data you have access to
- They respect collection permissions
- They refresh periodically and when you take actions

### Fingerprinting

Each suggestion has a fingerprint based on its evidence. If you dismiss a suggestion:
- It stays hidden while the situation is the same
- It reappears if the evidence changes (e.g., new low-stock products)

## Safety

Suggestions can only:
- **Send a visible prompt** — You see exactly what will be asked
- **Navigate** — Go to an admin page
- **Open a proposal** — View an existing proposal

Suggestions **cannot** apply changes directly. Any change still goes through the normal proposal → approval flow.

## Customization

Admins can:
- Enable/disable proactive suggestions
- Configure which signal detectors run
- Plugins can add their own domain-specific detectors

## Tips

- Check "Suggested for you" regularly for items needing attention
- Use follow-up chips for quick actions after Copilot responses
- Snooze suggestions you're aware of but can't address yet
- Dismiss suggestions that aren't relevant to your workflow
