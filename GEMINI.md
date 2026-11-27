# Ruvlora Workspace Rules

## Tailwind CSS v4 Theme & Utility Rules

- **Never use `[var(--...)]` arbitrary-value bracket syntax for design tokens** (for example, do not write `rounded-[var(--radius-md)]`, `bg-[var(--color-surface-canvas)]`, `text-[var(--color-ink-brand)]`, `shadow-[var(--shadow-sheet)]`, or `ease-[var(--ease-editorial)]`).
- **Use native Tailwind CSS v4 utilities backed by `@theme` / `@theme inline` in `globals.css`**:
  - Radius & elevation: use `rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg`, `shadow-sheet`, `shadow-popover`.
  - Colors & easing: use registered theme utilities (`bg-canvas`, `text-brand`, `border-hairline`, `ease-editorial`, etc.).
- **Adding new design tokens**:
  - Put literal values directly in `@theme { ... }` when the token uses Tailwind's theme namespace (`--color-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--font-*`) so utilities generate automatically.
  - Put alias mappings in `@theme inline { --color-alias: var(--source-token); }` only when referencing a distinct `:root` variable name (never write self-referential `--token: var(--token)` inside `@theme inline`).
- **Exception**: Arbitrary CSS variable overrides (`[--font-sans:var(--font-manrope)]`) or un-tokenized one-off pixel values (`max-w-[1440px]`) are allowed only when no theme utility exists.
