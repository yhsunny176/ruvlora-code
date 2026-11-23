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

## 2. Security Boundaries

- NEVER commit secrets, `.env` files, API keys, or private certificates to version control.
- All real credentials belong in local `.env` (ignored by `.gitignore`).
- New environment variables must be documented with dummy values in `.env.example`.

## 3. Frontend UI Protocol

- For frontend tasks (`frontend/web` and `frontend/admin`), the agent must check for user design screenshots.
- If screenshots are provided, the implementation must strictly match the visual layout, spacing, and styling.
- If no screenshots exist, the agent must ask for permission to use an autonomous luxury fragrance design.

## 4. Cash on Delivery (COD) Invariant

- The platform uses BDT currency and Cash on Delivery ONLY.
- Stock must be decremented atomically using PostgreSQL `SELECT ... FOR UPDATE` inside Drizzle transactions to prevent overselling.

## 5. Session Handoff Rule

- Before committing and pushing a completed task, overwrite `tasks/HANDOFF.md` (keep it under 40 lines) with the last completed task/commit, the next task ID and `tasks/todo.md` line range, files likely touched, relevant skills, and any environment quirks.
