# Project Skills Manual: Ruvlora Fragrance E-Commerce

This repository uses the **Antigravity Agent Skills System** to enforce engineering standards, architecture specs, and automated quality gates.

---

## 1. Active Skills in This Project

The following skills are actively utilized for this multi-brand fragrance e-commerce project:

| Skill                              | Invocation Command                                                                                                                                   | Primary Purpose in Ruvlora                                                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Spec-Driven Development**        | `/agent-skills:spec-driven-development`                                                                                                              | Governs Phase 0–1: Defines requirements, boundaries, and capability maps before writing code.                                                                                  |
| **Planning & Task Breakdown**      | `/agent-skills:planning-and-task-breakdown`                                                                                                          | Breaks down architectural deliverables into vertical slices (≤ 5 files per task) in `tasks/plan.md` & `tasks/todo.md`.                                                         |
| **Incremental Implementation**     | `/agent-skills:incremental-implementation`                                                                                                           | Executes tasks slice-by-slice with test verification and immediate atomic commits.                                                                                             |
| **CI/CD & Automation**             | `/agent-skills:ci-cd-and-automation`                                                                                                                 | Enforces pre-commit quality gates, GitHub Actions pipelines, and the automated `pnpm run ship` tool.                                                                           |
| **Frontend UI Engineering**        | `/agent-skills:frontend-ui-engineering`                                                                                                              | Builds production-grade, accessible UI following user-provided screenshots or luxury design standards.                                                                         |
| **GSAP React & Motion (`gsap-*`)** | `.agents/skills/gsap-react`, `gsap-scrolltrigger`, `gsap-performance`, `gsap-core`, `gsap-timeline`, `gsap-utils`, `gsap-plugins`, `gsap-frameworks` | Official GreenSock GSAP skills for React `useGSAP()`, `ScrollTrigger` + Lenis integration, and high-FPS performance while enforcing `DESIGN.md` §5 restraint ("not too much"). |
| **Test-Driven Development**        | `/agent-skills:test-driven-development`                                                                                                              | Drives development of critical backend checkout and inventory concurrency via Jest & Vitest tests first.                                                                       |

> **Standing Storefront Motion Rule:** Whenever building any `frontend/web` section, agents MUST load the relevant installed `.agents/skills/gsap-*` skill(s) (`gsap-react`, `gsap-core`, `gsap-scrolltrigger`, `gsap-timeline`, `gsap-performance`, `gsap-plugins`, `gsap-utils`) and pair the section with a suitable, restrained GSAP animation governed by `DESIGN.md` §5 and `ruvlora-workflow` §4.
>
> **Standing Responsive Paired-Task Rule:** Every desktop `frontend/web` section task MUST be followed immediately by a dedicated responsive conversion task (`-r`, using `/agent-skills:frontend-ui-engineering`) that adapts the section across all Tailwind CSS breakpoints (`320px`, `sm`, `md`, `lg`, `xl`, `1440px`) while keeping `1440px` desktop fidelity intact.
>
> **Standing GitHub Sync Rule:** Before preparing or starting any next task, agents MUST run `git status -sb` and confirm the working tree has zero uncommitted changes and local `dev` is fully pushed and synced with `origin/dev`.

---

## 2. Project-Level Custom Skills Directory

You can add project-specific skills that live directly inside this repository under:

```text
.agents/skills/<skill-name>/
├── SKILL.md          # Required: Main instruction file with YAML frontmatter
├── scripts/          # Optional: Helper scripts (e.g. database seed, sanity checks)
└── references/       # Optional: Manuals, design tokens, vendor docs
```

### Frontmatter Schema for New Skills:

```markdown
---
name: your-skill-name
description: >-
  Describe what this skill does and when the agent should activate it.
---

# Your Skill Title

Detailed instructions, step-by-step procedures, and rules for the agent.
```

---

## 3. How to Use Skills in Chat

You can trigger a skill at any point using its slash command:

```bash
# Example 1: Implement the next incremental task
/agent-skills:incremental-implementation Proceed with Task 2.4

# Example 2: Write tests for a critical module
/agent-skills:test-driven-development write tests for inventory stock deduction

# Example 3: Enforce UI screenshot matching
/agent-skills:frontend-ui-engineering build the product detail page from attached screenshot
```

---

## 4. Skills Backlog (Future Additions)

As the project expands, you can add custom skills under `.agents/skills/`:

- `courier-integration`: Integration runbook for Bangladesh couriers (Steadfast, Pathao, RedX).
- `sms-gateway`: Runbook for local SMS OTP verification (Greenweb / Elitbuzz).
- `perfume-catalog-import`: CSV batch-import runbook for perfume brands, notes, and variants.
