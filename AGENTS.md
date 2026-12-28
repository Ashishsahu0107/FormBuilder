# AGENTS.md — Mandatory FormBuilder Engineering Rules

All contributors and AI agents working in `d:\FormBuilder` MUST strictly follow these rules for all existing refactoring and future development.

---

## 1. File Size & Modularity
- **Maximum 500 lines per source code file.** Any `.ts` or `.tsx` file exceeding 500 lines must be split logically into focused sub-modules, sub-components, helpers, or route/service files.
- Keep functions small, single-purpose, and readable with shallow nesting.

---

## 2. Feature-Based Architecture
- Organize frontend code under `client/src/features/<feature-name>/` and shared cross-feature code under `client/src/shared/`.
- Organize backend code under `server/src/modules/<module-name>/`, shared middleware under `server/src/middleware/`, models under `server/src/models/`, and utilities under `server/src/utils/`.
- Every frontend feature module uses:
  - `api/` — API calls via `service.ts` (or `<feature>.service.ts`) using the centralized Axios client (`@/shared/api/client`). Never call `api` directly inside UI components or pages.
  - `types/` — All module-specific TypeScript interfaces and types.
  - `hooks/` — All module-specific custom hooks and TanStack Query hooks.
  - `components/` — Feature-specific UI components.
  - `pages/` — Route-level page components.
- Only put genuinely cross-feature reusable code into `client/src/shared/`.

---

## 3. Backend-Driven Architecture & Security
- **Backend is the single source of truth** for permissions, roles, navigation menus, table columns/filters, status metadata, and available actions (`/api/ui-config`).
- **Never hardcode** menus, permissions, roles, business rules, or production data in the frontend.
- **Backend must independently authorize and validate every protected action** (JWT + server-side session verification, RBAC, tenant/workspace isolation, and Zod input validation).
- Never expose secrets, passwords, OTPs, or raw private tokens in API responses, logs, or frontend code.
- Enforce centralized session expiration (`SESSION_DURATION_HOURS`) and never allow refresh tokens to extend the maximum session lifetime.

---

## 4. Code Quality & Maintenance
- Remove unused, duplicate, unwanted, and dead code promptly.
- Avoid duplicate API calls (use TanStack Query caching + Axios GET deduplication), duplicate UI components, and redundant dependencies.
- Handle loading, empty, error, and unauthorized states cleanly across all routes.
- Write clean, reusable, maintainable, production-ready TypeScript with zero `typecheck`, `lint`, or `spellcheck` errors.
- **Never break existing functionality.** Always run backend and frontend tests, typechecks, lint, spellcheck, and production builds after changes.
