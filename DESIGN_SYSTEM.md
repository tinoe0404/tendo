# Tendo Design System

Tendo's interface is calm, focused, and lightweight. It uses warm neutral
surfaces, a restrained green brand colour, readable typography, comfortable
spacing, subtle borders, and minimal motion. Components should keep attention
on the user's next task rather than add dashboard-like visual complexity.

## Tokens

Design tokens are centralized in `src/app/globals.css`:

- **Colour:** semantic variables for the background, foreground, cards,
  popovers, primary and secondary actions, muted content, borders, focus rings,
  success, warning, and destructive states. A `.dark` palette is included.
- **Typography:** Geist Sans and Geist Mono are loaded by the root layout.
  `--text-display`, `--text-title`, `--text-body`, and `--text-small` provide
  semantic sizes; `font-heading` and `font-body` use Geist Sans.
- **Spacing:** Tailwind's spacing scale is supplemented with `p-page`,
  `gap-section`, and `gap-component` tokens for shared layout rhythm.
- **Shape:** `rounded-card`, `rounded-input`, and `rounded-button` provide
  consistent component radii.
- **Interaction:** controls use semantic focus rings, visible disabled states,
  and short transitions. Skeleton is available for loading placeholders, and
  reduced-motion preferences are respected.

Prefer semantic Tailwind utilities such as `bg-background`, `text-foreground`,
`border-border`, `text-muted-foreground`, `bg-success`, and `bg-warning` over
hard-coded colours.

## Reusable components

Reusable shadcn/Base UI components live in `src/components/ui/`:

- **Controls:** Button, Input, Textarea, Label, Checkbox, Select
- **Surfaces and feedback:** Card, Badge, Separator, Skeleton, EmptyState
- **Overlays and menus:** Dialog, AlertDialog, ConfirmationDialog, DropdownMenu,
  Tooltip

Authentication presentation components in `src/components/auth/` compose these
shared primitives. Keep authentication behavior in its existing actions and
services; shared UI components should remain domain-neutral.

## Adding components

Use the configured shadcn CLI and review the generated files before accepting
changes, especially when an existing component has been customized:

```bash
npx shadcn@latest add <component>
```

For new components, use the semantic tokens and existing Base UI primitives.
Keep labels associated with controls, preserve keyboard focus visibility, use
meaningful accessible names, and check layouts at mobile and desktop widths.
Do not add a dependency when an installed primitive already provides the
required behavior.
