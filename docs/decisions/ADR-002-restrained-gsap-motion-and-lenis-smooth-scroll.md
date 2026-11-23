# ADR-002: Restrained GSAP Motion & Lenis Smooth Scroll Architecture

## Status

Accepted

## Date

2026-11-23

## Context

Ruvlora's customer storefront (`frontend/web`) follows a quiet-luxury editorial aesthetic (`DESIGN.md`) while targeting strict mobile performance budgets for Bangladeshi 4G shoppers (`Lighthouse ≥ 95`, `Mobile LCP < 2.0s`, `CLS < 0.05`, `INP < 150ms`).

The owner requested adding **Lenis smooth scrolling** (`lenis`) and **GSAP animations** (`gsap` + `@gsap/react`) to elevate the storefront feel, with a strict mandate: **"use GSAP animation in my website, but not too much"** and ensure project documentation gives AI agents clear context and boundaries.

Unconstrained animation in e-commerce storefronts frequently degrades conversion and Core Web Vitals through scroll-jacking, delayed above-the-fold hero rendering, heavy client component trees, and jarring bounce/elastic motion.

## Decision

Adopt **`lenis` (`^1.3.27`)**, **`gsap` (`^3.15.1`)**, and **`@gsap/react` (`^2.1.2`)** in `frontend/web` under a **"Quiet-Luxury Restraint"** motion architecture:

1. **Global Lenis Smooth Scroll Synchronized with GSAP Ticker:**
   - Implemented in `frontend/web/src/components/providers/smooth-scroll-provider.tsx` and mounted once in `frontend/web/src/app/layout.tsx`.
   - Synchronizes `lenis.on('scroll', ScrollTrigger.update)` and drives `lenis.raf(time * 1000)` via `gsap.ticker.add(...)` with `gsap.ticker.lagSmoothing(0)`.
   - Uses subtle desktop wheel inertia (`duration: 1.05`, `lerp: 0.1`, `smoothWheel: true`) and leaves mobile touch scrolling native (`syncTouch: false`) so 4G mobile devices retain zero-latency native touch physics.
   - Any scrollable overlay, modal, or drawer (`vaul` cart drawer, mobile filter drawer, search dropdown) MUST carry `data-lenis-prevent` so inner containers scroll independently.

2. **Where GSAP Is Allowed (Purposeful & Subtle Only):**
   - **Below-the-fold section entrance reveals:** Gentle vertical fade-up (`y: 16` → `0`, `opacity: 0` → `1`, `duration: 0.6s`, `ease: 'power2.out'`, `stagger: 0.07s`) triggered once via `ScrollTrigger` (`once: true`).
   - **Continuous Brand Logo Marquee (`Task 4.1e`):** Smooth horizontal ticker loop that pauses or decelerates gracefully on hover/focus.
   - **Fragrance Note Pyramid (`Task 4.3a`):** Subtle sequential reveal of Top, Heart, and Base note tiers on the Product Detail Page.
   - **Micro-editorial image reveals:** Subtle scale (`1.03` → `1.0`) on editorial banners where appropriate.

3. **Where GSAP Is Forbidden ("Not Too Much" Guardrails):**
   - **Never hide or delay the above-the-fold LCP Hero image** (`opacity: 0` initial state on the primary hero visual is forbidden because it directly delays Mobile LCP).
   - **Never use scroll-jacking, pinned horizontal page hijacking, elastic/bounce easings, 3D flips, or durations > 0.8s.**
   - **Never use GSAP for standard form/control micro-interactions** (buttons, search focus, filter checkboxes, cart quantity steppers, COD checkout inputs) — use lightweight CSS transitions (`150ms`) instead.
   - **Keep React Server Components (RSC) intact:** Do not add `'use client'` to entire page files just to run an animation. Isolate `useGSAP()` hooks inside small client leaf wrappers with scoped `container` refs.

4. **Accessibility (`prefers-reduced-motion: reduce`):**
   - `SmoothScrollProvider` checks `window.matchMedia('(prefers-reduced-motion: reduce)')` and skips Lenis initialization when reduced motion is requested.
   - All `useGSAP()` hooks must respect `prefers-reduced-motion: reduce` (using `gsap.matchMedia()` or early return) so content renders immediately in its final resting state without motion.

## Alternatives Considered

### Pure CSS `scroll-behavior: smooth` + CSS Keyframes Only

- **Pros:** Zero JavaScript bundle overhead.
- **Cons:** Cannot provide smooth wheel inertia across desktop browsers or frame-synchronized scroll-triggered editorial reveals and controllable marquee timelines.
- **Rejected:** Does not fulfill the owner's explicit requirement for GSAP and Lenis smooth scroll.

### Heavy Motion Everywhere (Full-Page Scroll Pinning & Complex Timelines)

- **Pros:** Flashy showcase animations.
- **Cons:** Violates the owner's instruction ("not too much"), clashes with Ruvlora's quiet-luxury aesthetic, and harms mobile 4G shopping speed and COD checkout conversion.
- **Rejected:** Violates both aesthetic direction and performance budgets.

## Consequences

- `gsap`, `@gsap/react`, and `lenis` are installed in `@ruvlora/web` (`frontend/web/package.json`).
- `SmoothScrollProvider` and `MOTION_CONFIG` live in `frontend/web/src/components/providers/smooth-scroll-provider.tsx`.
- Every future AI agent reading `DESIGN.md` (§5), `.agents/skills/ruvlora-workflow/SKILL.md`, `spec/SPEC-architecture.md`, `tasks/plan.md`, and `tasks/todo.md` is bound by these restraint rules.
