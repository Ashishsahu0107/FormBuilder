# AGENT.md — FormBuilder SaaS Architecture & Conventions

This guide describes the repository structure, module conventions, and verification commands for the **FormBuilder** MERN + TypeScript application (`d:\FormBuilder`).

---

## 1. Repository Layout

```text
FormBuilder/
├── client/                  # React 19 + TypeScript + Vite + Tailwind CSS v4 frontend
├── server/                  # Node.js + Express 5 + TypeScript + MongoDB (Mongoose) backend
├── postman/                 # Postman API collection(s)
└── DEPLOYMENT_GUIDE.md      # Production deployment guide
```

---

## 2. Frontend Architecture (`client/src/`)

The frontend follows a **Feature-Based Modular Architecture**:

```text
client/src/
├── App.tsx                  # Route definitions, lazy chunks, AuthProvider, QueryClientProvider
├── main.tsx                 # React entry point
├── index.css                # Global styles & Tailwind entry
├── assets/                  # Static assets
├── shared/                  # Cross-feature reusable code ONLY
│   ├── api/
│   │   ├── client.ts        # Centralized Axios instance (JWT, GET deduplication, 304 support)
│   │   └── queryClient.ts   # Shared TanStack QueryClient configuration
│   ├── components/
│   │   ├── common/          # Shared app components (BrandLogo, ErrorBoundary)
│   │   └── ui/              # Base UI primitives (button, card, dialog, input, label, tabs, badge, empty-state)
│   ├── constants/
│   ├── types/
│   │   └── api.types.ts     # Shared ApiResponse<T> / PaginatedResponse<T> types
│   └── utils/
│       └── cn.ts            # Classname utility
└── features/                # Domain feature modules
    ├── access-automation/
    ├── admin/
    ├── analytics/
    ├── auth/
    ├── automation/
    ├── dashboard/
    ├── form-builder/        # Core builder (special internal layout below)
    ├── forms/
    ├── notifications/
    ├── offline-forms/
    ├── payments/
    ├── print-history/
    ├── public/
    ├── qr-codes/
    ├── settings/
    ├── submissions/
    ├── support/
    ├── team/
    ├── templates/
    ├── user-management/
    └── webhooks/
```

### Standard Feature Module Convention

Each module under `client/src/features/<feature-name>/` organizes code by responsibility (create only the folders needed):

```text
<feature-name>/
├── api/          # <feature>.service.ts — Axios calls using @/shared/api/client
├── types/        # <feature>.types.ts — Request, response, and domain TypeScript interfaces
├── hooks/        # use<Feature>.ts — TanStack Query hooks, query keys, and feature state
├── components/   # Feature-specific UI components
└── pages/        # Route-level page components
```

### `features/form-builder/` Structure

```text
features/form-builder/
├── api/          # print.service.ts, themes.service.ts
├── components/   # Builder, designer, ShareDialog, DeleteFormModal, FormRenderer
├── fields/       # FieldRenderer.tsx + category modules:
│                 #   basic/, choice/, date-time/, rating/, media/, payment/, layout/, advanced/
├── hooks/        # useFormBuilder.ts, useFormDesigner.ts, useFormQuery.ts
├── logic/        # calculation.ts, validation.ts, LogicBuilderModal.tsx, __tests__/
├── pages/        # BuilderPage.tsx, DesignPage.tsx, PrintDesignerPage.tsx
├── preview/      # PreviewPage.tsx
├── print/        # paper-sizes.ts, print-templates.ts, print-pagination.ts,
│                 #   printable-styles.ts, PrintableFieldRenderer.tsx, PrintableFormDocument.tsx,
│                 #   PrintDesignerLeftPanel.tsx, PrintDesignerRightPanel.tsx
├── schemas/
├── sections/
├── types/        # schema.ts, print.ts, theme.ts
├── utils/        # field-registry.ts, themes.ts, theme-tokens.ts
└── index.ts      # Public module exports
```

### Frontend Rules

1. **Use `@/` path aliases** (resolves to `client/src/*`).
2. **Never call `api` directly inside UI components** — place HTTP requests in `features/<name>/api/*.service.ts` and wrap server state in `features/<name>/hooks/use*.ts` using TanStack Query.
3. **Keep `shared/` strictly generic** — never move domain/feature-specific logic into `shared/`.
4. **Preserve auto-save & request deduplication** — use `useFormBuilder`'s debounced single-flight save and `@/shared/api/client`.
5. **No `eval()` or unsafe dynamic JS** — formula evaluation must go through `features/form-builder/logic/calculation.ts`.

---

## 3. Backend Architecture (`server/src/`)

```text
server/src/
├── app.ts                   # Express app, security middleware, route mounting, error handler
├── index.ts                 # Server bootstrap & MongoDB connection
├── config/                  # Environment config & MongoDB connection pooling
├── lib/                     # Shared server libraries
├── middleware/              # auth, rbac, security, validate (Zod), error handling
├── models/                  # Mongoose schemas (User, Workspace, Form, FormVersion, Submission,
│                            #   Template, Theme, Webhook, EmailAutomation, FormSchedule,
│                            #   FormDraft, PrintHistory, PrintTemplate, Plan, Subscription,
│                            #   Payment, SupportTicket, Notification, AuditLog, PlatformSettings, etc.)
├── modules/                 # Feature route/controller/service modules:
│   ├── access-automation/
│   ├── auth/
│   ├── automations/
│   ├── dashboard/
│   ├── fields/
│   ├── forms/
│   ├── print/
│   ├── public/
│   ├── submissions/
│   ├── super-admin/
│   ├── support/
│   ├── templates/
│   ├── themes/
│   ├── versions/
│   └── workflow/
├── scripts/                 # Utility/seed scripts
├── types/                   # Shared backend TypeScript types
├── utils/                   # automation-dispatcher, crypto, email, plan-limits, response,
│                            #   seed, ssrf-guard, submission-validation, theme-validation
└── workers/                 # scheduler.worker.ts (background form open/close schedules)
```

### Backend Rules

1. **Workspace isolation & RBAC**: Every private route must enforce authentication (`auth.middleware.ts`), workspace ownership/isolation, and role permissions (`rbac.middleware.ts`).
2. **Validation**: Validate request payloads with Zod (`validate.middleware.ts`) and reuse `submission-validation.ts` / `theme-validation.ts` / `print.schema.ts`.
3. **Security**: Keep SSRF protection (`ssrf-guard.ts`), rate limiting (`security.middleware.ts`), HMAC webhook signing, and never expose secrets, passwords, or webhook secrets in responses/logs.

---

## 4. Verification Commands

### Client (`d:\FormBuilder\client`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run lint` | Run `oxlint` across `src/` |
| `npm run typecheck` | Run `tsc -b --noEmit` |
| `npm run spellcheck` | Run `cspell` using `client/cspell.json` |
| `npm run format` | Format `src/**/*.{ts,tsx,css}` with Prettier |
| `npm run test` | Run Vitest unit tests |
| `npm run build` | Typecheck + Vite production build |

### Server (`d:\FormBuilder\server`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express dev server (`tsx watch`) |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run spellcheck` | Run `cspell` using `server/cspell.json` |
| `npm test` | Run Vitest API/integration test suites |
| `npm run build` | Compile TypeScript + `tsc-alias` |
