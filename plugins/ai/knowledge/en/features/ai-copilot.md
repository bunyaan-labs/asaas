# AI Copilot Features

The AI Copilot is your intelligent assistant for managing content and data.

## What Can the Copilot Do?

### Reading & Searching

- Search documents across collections
- Count documents (e.g., "How many orders?")
- Get specific documents by ID
- Find content by criteria
- Answer questions about your data

### Charts & Visualizations

- Create live charts from your data (e.g., "Show orders per day this month")
- Visualize trends, breakdowns, and comparisons
- Export charts as CSV or PNG
- Refresh charts with current data

### Information Gathering

- Summarize collection contents
- Generate reports on data
- Analyze patterns (e.g., top-selling products)
- Find gaps in data (e.g., unpublished posts)

### Proposing Changes

- Create new documents (with approval)
- Update fields on existing documents
- Bulk edit multiple documents (with approval)
- Delete documents (with approval)
- Apply changes as draft or published
- Schedule changes for a future time (e.g., "at 10 PM tonight")

### Page Awareness & Explanations

- Understands which page you're viewing
- Knows your focused field and unsaved changes
- Explains any field when you click it in Explain Mode
- Highlights fields on the page when explaining

### Suggestions & Next Actions

- Offers follow-up action chips after responses
- Shows proactive suggestions based on your data
- Alerts you to items needing attention (low stock, pending reviews, etc.)

### Navigation & Help

- Navigate to admin sections
- Explain how to use the admin panel
- Answer questions about features
- Provide guidance on data management

## How to Use the Copilot

### Opening the Copilot

**Option 1: Keyboard Shortcut**

- Press `Cmd+K` (Mac) or `Ctrl+K` (Windows/Linux)
- A panel opens at the bottom of the screen

**Option 2: Launcher Button**

- Click the AI icon in the top toolbar
- Opens the copilot panel

**Option 3: Collection Context**

- When viewing a collection, the copilot has context
- Ask questions about that specific collection
- Reference current documents

### Asking Questions

Type naturally in the copilot input:

- "How many products do we have?"
- "Show me all orders from last month"
- "Who is the top customer by purchase amount?"
- "Update all product prices by 10%"
- "Where do I change the favicon?"
- "How do I publish a post?"

The AI understands context and responds helpfully.

## Examples

### Reading Data

**User:** "How many blog posts are published?"
**Copilot:** Searches Posts collection, returns count of published posts.

**User:** "Show me the top 5 bestselling products"
**Copilot:** Queries Products collection, sorts by sales, returns top 5.

**User:** "What orders are pending?"
**Copilot:** Filters Orders by status = pending, shows results.

### Proposing Changes

**User:** "Create a new product called 'Blue T-Shirt' with price $29.99"
**Copilot:**

1. Proposes creating a new product
2. You review the proposal
3. You approve or reject
4. Changes apply after approval

**User:** "Update all products in the Electronics category to include 'Ships within 2 days' in description"
**Copilot:**

1. Identifies affected products (20 items)
2. Creates a proposal with the changes
3. You review bulk edit proposal
4. You approve
5. All 20 products updated

### Navigation Help

**User:** "Where do I change the site logo?"
**Copilot:** "Go to Admin → Globals → Theme. You'll find logo upload fields there."

**User:** "How do I add a new user?"
**Copilot:** Explains how to navigate to Users collection and create new user.

### Charts & Visualizations

**User:** "Show me orders per day for the last 30 days"
**Copilot:** Creates a line chart showing daily order counts.

**User:** "Chart revenue by category this month"
**Copilot:** Creates a bar chart breaking down revenue by product category.

**User:** "Compare sales between Q1 and Q2"
**Copilot:** Creates a comparison chart with both periods.

Charts can be:

- Expanded to full screen
- Downloaded as PNG or CSV
- Refreshed with current data
- Viewed as a data table (accessibility)

### Scheduled Changes

**User:** "Increase the price of Organic Honey to £24 at 10 PM tonight"
**Copilot:**

1. Creates a proposal with the price change
2. Shows scheduled time: "Wed 6 Oct, 22:00 (Europe/London)"
3. You approve with "Apply at 22:00"
4. Reminder sent 15 minutes before
5. Change applies automatically at scheduled time
6. Confirmation sent after completion

You can cancel or reschedule before the time arrives.

### Page Context & Explanations

**User:** (on a Product edit page) "What is this page?"
**Copilot:** "You're editing **Organic Honey** (Products). It's published with 2 unsaved changes."

**User:** "Explain the meta description field"
**Copilot:** Explains the field type, validation rules, character limits, and best practices.

**User:** "Highlight the price field"
**Copilot:** Scrolls to and highlights the priceInGBP field with a pulse animation.

## Proposal System

When the copilot proposes changes:

1. **Review** — You see what will change
2. **Risk Assessment** — Low/medium/high risk is indicated
3. **Approve** — Accept the proposal
4. **Reject** — Discard without applying
5. **Applied** — Changes take effect (if approved)
6. **Revert** — Undo within 7 days (default)

### Understanding Risk Levels

- **Low** — Single document change, safe fields
- **Medium** — Multiple documents or sensitive fields
- **High** — Bulk edits affecting many documents
- **Critical** — Deletes or critical data changes

## Access & Permissions

The copilot respects your permissions:

- Can only read/write data you have access to
- Cannot bypass collection-level permissions
- Cannot access hidden globals
- Cannot bypass field-level restrictions

## AI Model Selection

Choose which AI model to use:

**Default Models:**

- GPT-4 (OpenAI) — Most capable, balanced cost
- Claude (Anthropic) — Very good reasoning
- Gemini (Google) — Strong at analysis
- DeepSeek — Cost-effective

**Configuration:**

- Admin can set default model
- You can switch models in settings
- Different models may give different answers

## Tips for Better Responses

### Be Specific

- "Show me orders from last week worth over $100" (good)
- "Show me recent expensive orders" (vague)

### Use Collection Names

- "How many products in the Electronics category?"
- Copilot knows which collection to search

### Reference Context

- "Update all blog posts I just saw"
- Copilot remembers recent items

### Ask Follow-Up Questions

- "Show me products with low stock"
- "How low is low? Less than 5?"
- Copilot learns from conversation

## Limitations

The copilot cannot:

- Access data outside your permissions
- Make changes without approval (except reading)
- Execute arbitrary code
- Access external APIs directly
- Modify system configuration

## Common Issues

### "I don't have permission to read that collection"

- Your role doesn't have access to that collection
- Contact admin to request access
- Collections you can access are listed in copilot capabilities

### "The copilot gave wrong information"

- It may have searched the wrong collection
- Ask more specific questions with collection names
- Report errors to admin to improve knowledge base

### "The proposed change looks wrong"

- Don't approve it
- Reject and ask the copilot to try again
- Or make the change manually in admin panel

## Keyboard Shortcuts

- `Cmd+K` / `Ctrl+K` — Open copilot
- `Esc` — Close copilot
- `Tab` — Autocomplete suggestions
- `Up/Down arrows` — Navigate message history
- `Enter` — Send message
- `Shift+Enter` — New line in message

## Feedback

Help improve the copilot:

- Report inaccurate answers
- Suggest features you'd like
- Share what questions you ask
- Contact admin with feedback
