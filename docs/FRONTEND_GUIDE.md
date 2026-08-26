# Frontend Guide

A working reference for this codebase, written for someone new to Next.js.
Read top to bottom once; after that use it to look things up.

---

## 1. How Next.js differs from plain React

If you have used React with Vite or Create React App, three things are new.

### Folders are routes

There is no router configuration. A folder inside `src/app/` becomes a URL,
and a file called `page.tsx` inside it becomes the page served at that URL.

| File                        | URL         |
| --------------------------- | ----------- |
| `src/app/page.tsx`          | `/`         |
| `src/app/rewards/page.tsx`  | `/rewards`  |

Only files with these reserved names become routes. Everything else in the
folder is just a normal file.

Reserved filenames you will see in this project:

| Filename        | What it does                                              |
| --------------- | --------------------------------------------------------- |
| `page.tsx`      | The page itself                                            |
| `layout.tsx`    | Wraps every page below it in the folder tree               |
| `loading.tsx`   | Shown automatically while the page loads                   |
| `error.tsx`     | Shown automatically if the page throws                     |
| `not-found.tsx` | Shown for a 404                                            |

`loading.tsx` and `error.tsx` are worth knowing about: the brief asks for
loading and error states, and Next.js will wire these up for you without any
`isLoading` bookkeeping in your own code.

### Layouts nest

`src/app/layout.tsx` renders `<html>` and `<body>` and wraps every page in
the app. Anything put there — the header, the coin balance, the theme
provider — appears everywhere without being repeated.

Layouts also **preserve state across navigation**. Moving from `/` to
`/rewards` re-renders the page but not the layout, so the header does not
flicker or refetch.

### Components run on the server by default

This is the largest departure from plain React.

By default a component in `src/app/` runs **on the server**. It executes
during the request, produces HTML, and ships that HTML to the browser. Its
JavaScript is never sent. That makes pages fast and keeps bundles small.

The trade-off: a server component cannot use anything that only exists in a
browser.

| Not allowed in a server component | Reason                    |
| --------------------------------- | ------------------------- |
| `useState`, `useReducer`          | No state on the server    |
| `useEffect`                       | Nothing to run it against |
| `onClick`, `onChange`             | No event loop             |
| `window`, `document`, `localStorage` | Do not exist           |

To opt a file into running in the browser, make `"use client"` the very
first line of the file:

```tsx
"use client";

import { useState } from "react";

export function FilterBar() {
  const [query, setQuery] = useState("");
  // ...
}
```

**The rule for this project:** if it responds to the user, it needs
`"use client"`. The filter bar, the sortable table header, the modal, the
chart click handler. Purely presentational components do not.

`"use client"` marks a **boundary**, not a single file. Everything imported
by a client component also becomes client code, so put the directive as low
in the tree as you can rather than at the top of a page.

---

## 2. Import alias

`@/` is configured in `tsconfig.json` to mean `src/`.

```tsx
import { Button } from "@/components/ui/Button/Button";
```

Always prefer this over relative paths. It does not break when a file moves.

---

## 3. CSS Modules

A file whose name ends in `.module.css` gets its class names rewritten to be
globally unique at build time. `.button` in `Button.module.css` becomes
something like `Button_button__x7f2a`, so it cannot collide with `.button`
anywhere else.

You import the file as an object and read class names off it:

```tsx
import styles from "./Button.module.css";

<button className={styles.button} />
```

For conditional and combined classes we use `clsx`, which ignores anything
falsy:

```tsx
import { clsx } from "clsx";

className={clsx(
  styles.button,        // always
  styles[variant],      // styles.primary, styles.danger, ...
  fullWidth && styles.fullWidth,  // only when true
  className,            // whatever the caller passed
)}
```

Global styles — the reset, focus rules, the `.srOnly` helper — live in
`src/app/globals.css`, which is imported once in the root layout.

---

## 4. Project structure

```
src/
├─ app/                     Routes. One folder per URL.
│  ├─ layout.tsx            Wraps everything. Fonts, metadata, theme script.
│  ├─ globals.css           Reset, focus, motion. Imported once.
│  └─ page.tsx              The dashboard at "/"
│
├─ components/
│  ├─ ui/                   DESIGN SYSTEM. Generic and reusable.
│  │  ├─ Button/
│  │  │  ├─ Button.tsx
│  │  │  └─ Button.module.css
│  │  ├─ Card/  Badge/  Table/  Modal/  Input/  Select/  Skeleton/
│  │  └─ index.ts           Barrel export
│  │
│  ├─ transactions/         FEATURE. Knows about transactions.
│  ├─ analytics/            FEATURE. Knows about charts.
│  ├─ rewards/              FEATURE. Knows about coins.
│  └─ layout/               App shell: header, nav
│
├─ styles/
│  └─ tokens.css            Every colour, space and size in the app
│
├─ hooks/                   Shared React hooks
├─ lib/                     Framework-free helpers (formatting, API client)
└─ types/                   Shared TypeScript types
```

### The one rule that matters

**`ui/` must never import from `transactions/`, `analytics/` or
`rewards/`.** The dependency arrow points one way:

```
app/  →  components/transactions/  →  components/ui/
```

A `Button` that knows what a coin is stops being a `Button`. Keeping this
boundary clean is what makes the design system a design system rather than a
folder of miscellaneous components.

---

## 5. Design tokens

`src/styles/tokens.css` holds every colour, spacing step, font size, radius,
shadow and duration in the application. It has two layers.

**Primitives** are raw values. Components never use them directly.

```css
--c-brand-600: #5b45e0;
--c-neutral-200: #e4e7ee;
```

**Semantic tokens** describe a role. Components only use these.

```css
--action-bg: var(--c-brand-600);
--border-subtle: var(--c-neutral-200);
```

The payoff is the dark theme. Because components reference roles rather than
colours, dark mode redefines only the semantic layer:

```css
:root[data-theme="dark"] {
  --action-bg: var(--c-brand-500);
  --border-subtle: var(--c-neutral-800);
}
```

No component CSS changes. No second palette to keep in sync.

### The rule

> No component stylesheet contains a raw colour, hex value, or font size.
> Every value resolves to a `var(--…)` from `tokens.css`.

You can verify this at any time:

```bash
grep -rnE "#[0-9a-fA-F]{3,8}" src/components/
```

That should return nothing.

### Why the theme is set in JavaScript

`layout.tsx` contains a small script that runs before the page paints. It
reads `localStorage`, falls back to the operating system preference, and
stamps `data-theme="dark"` or `"light"` onto `<html>`.

Doing it this way rather than with a `@media (prefers-color-scheme: dark)`
block means the dark palette is written **once**. The alternative requires
declaring it twice — once in the media query, once again for a manual
toggle — and keeping both copies in sync forever.

---

## 6. Component conventions

Every component in `ui/` follows the same shape.

### Refs are plain props

React 19 removed the need for `forwardRef`. A ref is just another prop:

```tsx
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
}
```

### Extend the native element's props

```tsx
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>
```

This means `onClick`, `aria-label`, `data-*`, `form`, and everything else a
real `<button>` accepts works without being re-declared. Spread the rest
onto the element:

```tsx
export function Button({ variant, size, ...rest }: ButtonProps) {
  return <button {...rest} />;
}
```

### Variants are string unions, not booleans

```tsx
// Good — mutually exclusive by construction
variant?: "primary" | "secondary" | "ghost" | "danger";

// Bad — nothing stops isPrimary and isDanger both being true
isPrimary?: boolean;
isDanger?: boolean;
```

### Always accept `className`

The caller occasionally needs a margin or a grid placement. Accepting
`className` and passing it last to `clsx` lets them do that without a
wrapper `<div>`.

---

## 7. CSS techniques used in this codebase

These are the details the brief is looking at. Each appears in at least one
component.

### Loading without layout shift

```css
.button[data-loading] .content {
  visibility: hidden;
}
```

`visibility: hidden` hides the label but keeps its box, so the button holds
its width. `display: none` would collapse it to spinner-width and jolt
everything beside it. The spinner sits in an absolutely positioned layer.

### Focus visible only for keyboards

Defined once, globally, in `globals.css`:

```css
:focus { outline: none; }

:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}
```

`:focus-visible` is the browser's own judgement about whether focus came
from a keyboard. Keyboard users get a clear ring; mouse users do not get a
ring after clicking. Never remove focus styling without replacing it.

### Hover disabled on touch

```css
@media (hover: none) {
  .button:hover { background-color: revert; }
}
```

On a touchscreen, `:hover` sticks after a tap and the element stays visibly
"hovered" until you tap elsewhere. This query targets devices with no real
hover and turns it off.

### Guarding against the reduced-motion reset

`globals.css` collapses all animation to near-zero for users who ask for
reduced motion. For a spinner that would freeze it mid-rotation, which reads
as broken. `Spinner.module.css` overrides it with an opacity pulse instead —
still communicating activity, without spinning.

### `border-collapse: separate`

Set globally on `table`. `position: sticky` does not work on `<th>` when a
table uses `border-collapse: collapse`. Since the sticky header is a
requirement, the global reset opts every table into `separate` and the table
draws its own cell borders.

### No `overflow-x: hidden` on `body`

The Next.js template ships with it. It was removed. It hides horizontal
overflow bugs instead of fixing them, and — more importantly here — an
`overflow` value other than `visible` on an ancestor silently breaks
`position: sticky` on descendants.

---

## 8. Useful commands

Run from `frontend/`.

Start the dev server at http://localhost:3000:

```bash
npm run dev
```

Type-check without building:

```bash
npx tsc --noEmit
```

Production build — run before every commit:

```bash
npm run build
```

Check no raw colours leaked into component CSS:

```bash
grep -rnE "#[0-9a-fA-F]{3,8}" src/components/
```
