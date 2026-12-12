---
name: "TechTotsGen Design System"
description: "A dark-first, dual-mode digital ecosystem design system pairing deep charcoal and crisp ash surfaces with refined purple accents and Inter typography."
---

## Overview

TechTotsGen ("Sparking Curiosity, Building the Future.") is an integrated social, educational, entertainment, and collaboration platform designed for learners, creators, families, and communities. The visual language balances **Apple's** spatial restraint, **Linear's** precision navigation, **Notion's** calm document clarity, **Discord's** structured community energy, and **Instagram/YouTube's** media-first discovery.

The interface is **modern, minimal, and high-craft**: dark mode is the default experience, supported by a clean, ash-and-white light mode. Content leads; chrome recedes. Every screen preserves the official TechTots stacked geometric wordmark (`uploads/whatsapp-image-2026-11-27-at-2-01-37-pm-67d121.jpg`) without alteration, distortion, or replacement.

### Do's and Don'ts
- **Do** preserve the official TechTots logo artwork, proportions, and high-contrast framing on both light and dark surfaces.
- **Do** use dark mode (`dark:` tokens) as the primary appearance while supporting full light mode (`light:` tokens) parity.
- **Do** rely on tonal surface steps and crisp 1px hairline borders (`outline-variant`) for hierarchy.
- **Don't** use excessive gradients, neon glow effects, unnecessary glassmorphism (`backdrop-blur`), or overly rounded pill cards.
- **Don't** use generic AI dashboard tropes, decorative numbered badges, or inconsistent icon weights.

## Colors

Deep charcoal and neutral ash surfaces form a calm, glare-free canvas so user-generated media, video, code, and scripture remain the focal point. A refined purple (`#7C3AED` / `#D2BBFF`) serves as the primary interactive accent, paired with deliberate semantic hues for success, warning, and error states.

- **Primary:** Refined purple used for primary actions, active navigation indicators, and focus rings.
- **Surfaces:** Deep charcoal (`#131316`–`#2A2A2D`) in dark mode and clean white/ash (`#FFFFFF`–`#EAE7EB`) in light mode.
- **Semantic:** Dedicated success, warning, and error tokens used strictly for status feedback, validation, and live indicators.

```yaml
colors:
  light:
    primary: "#630ED4"
    on-primary: "#FFFFFF"
    primary-container: "#7C3AED"
    on-primary-container: "#EDE0FF"
    secondary: "#6A4FA0"
    on-secondary: "#FFFFFF"
    secondary-container: "#EADDFF"
    on-secondary-container: "#3B1E6F"
    tertiary: "#7D3D00"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFE0CD"
    on-tertiary-container: "#4F2500"
    success: "#15803D"
    on-success: "#FFFFFF"
    success-container: "#DCFCE7"
    on-success-container: "#14532D"
    warning: "#B45309"
    on-warning: "#FFFFFF"
    warning-container: "#FEF3C7"
    on-warning-container: "#78350F"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FBF8FC"
    on-background: "#1B1B1E"
    surface: "#FBF8FC"
    surface-dim: "#DCD9DD"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F6F2F7"
    surface-container: "#F0EDF1"
    surface-container-high: "#EAE7EB"
    surface-container-highest: "#E4E1E6"
    on-surface: "#1B1B1E"
    surface-variant: "#E9DEF4"
    on-surface-variant: "#4A4455"
    outline: "#7B7487"
    outline-variant: "#CCC3D8"
    inverse-surface: "#303033"
    inverse-on-surface: "#F3F0F4"
    inverse-primary: "#D2BBFF"
  dark:
    primary: "#D2BBFF"
    on-primary: "#3F008E"
    primary-container: "#7C3AED"
    on-primary-container: "#EDE0FF"
    secondary: "#D2BBFF"
    on-secondary: "#3B1E6F"
    secondary-container: "#523787"
    on-secondary-container: "#EADDFF"
    tertiary: "#FFB784"
    on-tertiary: "#4F2500"
    tertiary-container: "#713700"
    on-tertiary-container: "#FFE0CD"
    success: "#4ADE80"
    on-success: "#052E16"
    success-container: "#14532D"
    on-success-container: "#DCFCE7"
    warning: "#FBBF24"
    on-warning: "#451A03"
    warning-container: "#78350F"
    on-warning-container: "#FEF3C7"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#131316"
    on-background: "#E4E1E6"
    surface: "#131316"
    surface-dim: "#0E0E11"
    surface-bright: "#39393C"
    surface-container-lowest: "#0E0E11"
    surface-container-low: "#1B1B1E"
    surface-container: "#1F1F22"
    surface-container-high: "#2A2A2D"
    surface-container-highest: "#353438"
    on-surface: "#E4E1E6"
    surface-variant: "#4A4455"
    on-surface-variant: "#CCC3D8"
    outline: "#958DA1"
    outline-variant: "#353438"
    inverse-surface: "#E4E1E6"
    inverse-on-surface: "#303033"
    inverse-primary: "#630ED4"
```

## Typography

**Inter** drives all display, heading, body, and UI label roles for crisp legibility across dense application shells and long-form reading. **JetBrains Mono** supports technical snippets, project IDs, and tabular data. Every display/headline level above `32px` defines a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

TechTotsGen uses a **desktop-first responsive architecture** built on a strict **4px / 8px spacing scale**:

- **Desktop (`>=1024px`):** Persistent left navigation sidebar (`240px`), top utility/search bar (`64px`), spacious central content column (`max-w-5xl` or fluid 12-column grid), and an optional contextual right rail (`300px`) on feed, community, and live screens.
- **Tablet (`768px–1023px`):** Collapsible left navigation drawer, adapted 2-column content grids, and stacked contextual panels.
- **Mobile (`<768px`):** Dedicated mobile layout with a compact top bar (`56px`), single-column content flow, 44px minimum touch targets, and a fixed bottom navigation bar.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is achieved through **tonal surface layering** and **crisp 1px hairline borders** (`outline-variant`), inspired by Linear and Apple's dark interfaces. Cards sit one tonal step above the canvas (`surface-container-low` on `surface`), interactive panels step to `surface-container`, and overlays/modals sit at `surface-container-high` with a subtle diffused shadow. Avoid heavy drop shadows, neon glows, and `backdrop-blur` glassmorphism.

## Shapes

Corners are **restrained and architectural**—enough softness to feel approachable for families and learners without drifting into bubbly or overly rounded cards.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and understated. Hover and focus transitions resolve in `120ms`, while drawers, modals, and route panels enter smoothly in `220ms` with a decelerating curve. All motion respects `prefers-reduced-motion` and animates only `transform`, `opacity`, and `color`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Clear, encouraging, and grounded—never hype-driven or patronizing.
- **Capitalisation:** Sentence case for headings, labels, navigation items, and buttons (e.g., `Create account`, `Explore communities`, `Join live session`).
- **Action Labels:** Specific verb phrases (`Publish post`, `Start reading plan`, `Save changes`) rather than generic `Submit` or `OK`.
- **Empty & Error States:** Explain what happened in plain language and provide one clear next action.
- **Numbers & Time:** Use `tabular-nums` for counts, durations, and timestamps; format relative times concisely (`2m ago`, `Yesterday`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
