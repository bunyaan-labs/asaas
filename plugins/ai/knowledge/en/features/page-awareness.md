# Page Awareness & Explain Mode

The Copilot understands exactly what you're looking at in the Admin panel.

## What the Copilot Knows

When you chat with the Copilot, it automatically knows:

- **Current view** — Dashboard, list, edit, create, or custom view
- **Collection/Global** — Which collection or global you're viewing
- **Document** — The specific document you're editing (title, status)
- **Locale** — Your current admin language
- **Focused field** — Which field has focus
- **Unsaved changes** — Fields you've modified but not saved
- **Validation errors** — Any errors preventing save
- **Selected items** — Items selected in a list view
- **Text selection** — Highlighted text for "explain this"

## Context-Aware Questions

Because the Copilot knows your context, you can ask:

- "What is this page?" — Get a summary of where you are
- "Explain this document" — Understand the current document's purpose and state
- "What fields are required?" — See what needs to be filled
- "Why can't I save?" — Understand validation errors
- "Update this product's price to £30" — "This" refers to the current document

## Explain Mode

Toggle **Explain Mode** to get field-by-field explanations:

1. Click the "Explain Mode" toggle in the Copilot
2. Field outlines appear on the page
3. Click any field to get an explanation
4. The Copilot explains:
   - Field type and purpose
   - Whether it's required
   - Validation rules (min/max, pattern, etc.)
   - Available options (for select fields)
   - Conditional logic (when it appears/hides)
   - Localization info
   - Related knowledge and tips

## Field Highlighting

The Copilot can highlight fields on the page:

- "Highlight the price field" — Scrolls to and pulses the field
- "Show me where the meta description is" — Navigates to the right tab and highlights

Highlighting:
- Switches to the correct tab if needed
- Scrolls the field into view
- Shows a pulse animation
- Works with RTL layouts

## Unsaved Changes Awareness

If you have unsaved changes, the Copilot:

- Tells you which fields have changed
- Shows old → new values
- Warns that proposals are based on the **saved** version
- Won't overwrite your unsaved edits

Example:
> "You're editing **Organic Honey** with unsaved changes: priceInGBP (20 → 24), stock (12 → 30). Note: Any proposals I create will be based on the saved values."

## Validation Error Help

When you can't save due to validation errors, ask:

- "Why can't I save?"
- "What's wrong with the form?"
- "Explain this error"

The Copilot will:
- List each validation error
- Explain why it's failing
- Suggest how to fix it

## List View Context

On list views, the Copilot knows:

- Current filters and search query
- Selected items (for bulk operations)
- Sort order
- Total document count

This enables:
- "Update all selected products" — Acts on your selection
- "Chart these filtered orders" — Uses the current filter
- "Export this list" — Respects current filters

## Custom Views

Custom admin views (like Bulk Editor, Analytics Dashboard) can publish their own context to the Copilot, enabling domain-specific assistance.

## Privacy

The Copilot:
- Never sees password fields
- Never sees excluded/PII fields
- Only receives redacted form values
- Cannot use page context to bypass permissions
