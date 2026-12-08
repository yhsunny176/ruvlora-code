---
name: ruvlora-workflow
description: >-
  Project-specific development workflow for Ruvlora Perfume E-Commerce.
  Enforces conventional commit standards, secret avoidance, UI screenshot matching, and automated GitHub push on task completion.
---

# Ruvlora Project Development Workflow

This skill contains the standing project-specific rules and development procedures for Ruvlora.

## 1. Commit and Push Rule

- Every completed task MUST be committed and pushed immediately to the `dev` branch.
- Commit messages MUST follow Conventional Commits 1.0.0: `<type>(<scope>): <subject>`.
- Scopes: `web`, `admin`, `api`, `db`, `shared`, `infra`, `deps`, `seo`.
- Quality gates (lint, typecheck, tests) must be verified before pushing.
- **Pre-Next-Task GitHub Sync Check:** Before closing a task or preparing for the next task, ALWAYS run `git status -sb` and `git status --short` to verify that:
  1. Zero uncommitted or untracked project changes remain in the working tree (only `.gitignore`d files may remain untracked).
  2. Local `dev` is fully pushed and in sync with `origin/dev` (not ahead by any commits).
- Never begin the next task until the repository is clean and pushed to GitHub.

## 2. Security Boundaries

- NEVER commit secrets, `.env` files, API keys, or private certificates to version control.
- All real credentials belong in local `.env` (ignored by `.gitignore`).
- New environment variables must be documented with dummy values in `.env.example`.

## 3. Frontend UI Protocol

- For frontend tasks (`frontend/web` and `frontend/admin`), the agent must check for user design screenshots.
- If screenshots are provided, the implementation must strictly match the visual layout, spacing, and styling.
- If no screenshots exist, the agent must ask for permission to use an autonomous luxury fragrance design.
- **Desktop → Responsive Paired Task Rule (`frontend/web`):** Every storefront section is built in a mandatory 2-task pair:
  1. **Desktop Task:** Implement the desktop section matching the owner's `1440px` reference screenshot, `DESIGN.md` tokens, and a section-suitable GSAP animation.
  2. **Responsive Conversion Task (`-r`, immediate next task):** Immediately follow each completed desktop section task with a dedicated responsive conversion task using `frontend-ui-engineering` and Tailwind CSS breakpoints (`320px` base, `sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `1440px` max container), preserving strict desktop fidelity while guaranteeing zero horizontal overflow, WCAG touch targets, and verified responsive layout across `320px`, `768px`, `1024px`, and `1440px`.

## 4. Motion & Smooth Scroll Rule (GSAP + Lenis)

- `frontend/web` uses **Lenis** (`lenis` via `SmoothScrollProvider`) synced with the **GSAP** ticker (`gsap` + `@gsap/react`), governed by `DESIGN.md` §5 and `docs/decisions/ADR-002-restrained-gsap-motion-and-lenis-smooth-scroll.md`.
- **Section-Suitable GSAP Animation Requirement:** When building any `frontend/web` section, you MUST consult the installed GSAP agent skills (`.agents/skills/gsap-react`, `gsap-core`, `gsap-scrolltrigger`, `gsap-timeline`, `gsap-performance`, `gsap-plugins`, `gsap-utils`) and implement a suitable, restrained GSAP animation tailored to that section's purpose (within `DESIGN.md` §5.3 guardrails).
- **Keep GSAP subtle and restrained ("not too much"):**
  - Use `useGSAP()` with scoped refs for subtle section reveals (`y: 16 → 0`, `opacity: 0 → 1`, `duration: 0.6s`, `ease: 'power2.out'`, `once: true`), the Brand Logo Marquee loop, and the Fragrance Note Pyramid reveal.
  - **NEVER** animate above-the-fold LCP Hero images from `opacity: 0`, **NEVER** use scroll-jacking/pinning or bounce/elastic easings, and **NEVER** replace simple CSS transitions on inputs/buttons/checkout forms with GSAP.
  - **Product Card Quick-Action Animation Standard (Mandatory for All Future Cards):** Every product card MUST include a smooth Add to Cart reveal on desktop (`lg+` hover/focus: `translate-y-3 scale-[0.98] opacity-0` → `translate-y-0 scale-100 opacity-100`, `duration-300 ease-editorial`, visible by default on `< lg` as a solid button) and a top-right Add to Favourite button hover animation (`duration-[250ms] ease-editorial hover:scale-110` with inner heart SVG micro-bloom and `active:scale-95`).
  - **Universal Button Easing Standard:** Every button and CTA link MUST include a smooth transition duration (`250ms–300ms`, `--duration-button` / `--duration-card-action`) paired with `ease-editorial` (`cubic-bezier(0.22, 1, 0.36, 1)`) and `motion-reduce:transition-none`.
  - **ALWAYS** add `data-lenis-prevent` to scrollable modals/drawers (`vaul` cart & filter drawers) and honor `prefers-reduced-motion: reduce`.

## 5. Cash on Delivery (COD) Invariant

- The platform uses BDT currency and Cash on Delivery ONLY.
- Stock must be decremented atomically using PostgreSQL `SELECT ... FOR UPDATE` inside Drizzle transactions to prevent overselling.

## 6. Session Handoff Rule

- Before committing and pushing a completed task, overwrite `tasks/HANDOFF.md` (keep it under 40 lines) with the last completed task/commit, the next task ID and `tasks/todo.md` line range, files likely touched, relevant skills, and any environment quirks.
- Every handoff must include a **Skills to Use** line telling the next session to invoke the relevant `/agent-skills:*` skills for the next task (e.g. `/agent-skills:incremental-implementation`, `/agent-skills:test-driven-development`, `/agent-skills:frontend-ui-engineering`, `/agent-skills:api-and-interface-design`, `/agent-skills:security-and-hardening`, `/agent-skills:code-review-and-quality`), plus `ruvlora-workflow`.
