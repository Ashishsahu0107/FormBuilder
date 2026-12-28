# Backend-Driven Dynamic UI Architecture — Audit Report

## 1. Hardcoded Frontend Dependencies Discovered & Resolved

| Area | File(s) | Hardcoded Dependency | Backend Source of Truth (Implemented) | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Sidebar Navigation** | `DashboardLayout.tsx` | Hardcoded `navItems` array and `ADMIN_ROLES` check | `GET /api/ui-config` -> `navigation` + `DynamicSidebar` | Resolved |
| **Admin Navigation** | `AdminLayout.tsx` | Hardcoded 12-item `navItems` array | `GET /api/ui-config` -> `adminNavigation` + `DynamicSidebar` | Resolved |
| **Route Authorization** | `App.tsx` | Hardcoded `ADMIN_ROLES` array in `AdminRoute` | `DynamicPermissionGuard` (`capability="canAccessAdmin"`) | Resolved |
| **Role Checks in Pages** | `FormsManagementPage.tsx`, `TemplatesPage.tsx`, `AuditLogsPage.tsx`, `BuilderHeader.tsx` | Inline `user?.role === "ADMIN"` checks | `useUiConfig()` (`hasPermission`, `can`) & `availableActions` | Resolved |
| **Status Values & Badges** | `BuilderHeader.tsx`, `FormsManagementPage.tsx` | Hardcoded `STATUS_BADGE_MAP`, filter tabs, and transitions | `GET /api/ui-config` -> `statuses.form` & `tables.forms.filterTabs` | Resolved |
| **CRUD & Row Actions** | `FormsManagementPage.tsx` | Hardcoded row action menus and toolbar buttons | Per-item `availableActions` from `/api/forms` + `DynamicActionRenderer` | Resolved |
| **Table Column Schemas** | `FormsManagementPage.tsx`, `AuditLogsPage.tsx` | Hardcoded table metadata | `GET /api/ui-config` -> `tables.forms`, `tables.auditLogs` + `DynamicTable` | Resolved |
| **Field Catalog** | `field-registry.ts` | Static frontend-only field metadata | `GET /api/ui-config` -> `fieldCatalog` | Resolved |

## 2. Missing Backend APIs & Configurations

1. **Centralized UI Bootstrap Config (`GET /api/ui-config`)**: Missing single endpoint returning `permissions`, `navigation`, `adminNavigation`, `statuses`, `tables`, `fieldCatalog`, and `features` for the authenticated user.
2. **Per-Resource Action Capabilities (`availableActions`)**: `GET /api/forms` returns raw form documents without resolved `availableActions` (`canEdit`, `canDelete`, `canPublish`, `canSubmitReview`, `canApprove`, `canViewSubmissions`, `canExport`).
3. **Reusable Dynamic UI Engine**: Missing `DynamicSidebar`, `DynamicNavigation`, `DynamicActionRenderer`, `DynamicTable`, `DynamicFormRenderer`, `DynamicPermissionGuard`, and `DynamicPageRenderer` components.
