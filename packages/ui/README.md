# @bunyaan/ui

Internal UI component library for the [Asaas](https://github.com/bunyaan-labs/asaas) ecosystem.

## ⚠️ Notice

This package is an internal dependency of the Asaas platform and is not intended for standalone use. It provides shared React UI components used by other `@bunyaan/*` packages.

## Features

- Button, Input, Label, Checkbox components
- Select and RadioGroup components
- Popover component
- Tailwind CSS integration with `cn()` utility

## Installation

```bash
pnpm add @bunyaan/ui
```

## Peer Dependencies

- React 18 or 19
- React DOM 18 or 19

## Usage

This package is automatically included as a dependency of Asaas plugins. Direct usage is not recommended unless you're building an Asaas-compatible plugin.

```tsx
import { Button, Input, Select } from '@bunyaan/ui'
```

## Related Packages

- [@bunyaan/asaas](https://www.npmjs.com/package/@bunyaan/asaas) - The main Asaas platform plugin
- [@bunyaan/payload-frontend-editor](https://www.npmjs.com/package/@bunyaan/payload-frontend-editor) - Frontend visual editor

## License

MIT
