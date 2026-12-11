# Data Access Levels

The AI operates under a strict access ceiling configured by the plugin author. No model can access data beyond these limits.

## Access Levels

- **none** — Collection is invisible to the AI.
- **read** — AI can search and read documents but cannot propose changes.
- **propose** — AI can propose creates, updates, and (if enabled) deletes.

## Excluded Fields

Fields like passwords, API keys, and payment tokens are always redacted before any data is sent to the model. Additional fields can be excluded per collection in plugin options.

## Configuring Access

Set ceilings in `aiPlugin({ dataAccess: { collections: { products: { access: 'propose' } } } })`. Admins can lower the ceiling at runtime in AI Settings but cannot raise it above what the code allows.

## MCP Access

MCP (Model Context Protocol) clients receive the same access ceilings. Use `buildMcpPluginOptions` to expose collections to external MCP-compatible tools.
