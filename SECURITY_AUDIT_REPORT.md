# FormFlow Security Audit Report

## 1. Executive Summary

A comprehensive end-to-end security audit was conducted across the **FormFlow** MERN + TypeScript application (`d:\FormBuilder\server` and `d:\FormBuilder\client`), covering authentication, session management, role-based access control (RBAC), API endpoints, database queries, file upload validation, spreadsheet exports, webhook SSRF protections, frontend XSS vectors, HTTP security headers, and npm dependencies.

All identified **Critical**, **High**, and **Medium** vulnerabilities in application code were remediated, automated security regression tests were added (`server/tests/security.test.ts`), and both backend and frontend test, lint, typecheck, spellcheck, and build pipelines passed after the final edits.

---

## 2. Project Security Overview

| Layer | Technology / Controls Verified |
| --- | --- |
| **Backend API** | Express 5, TypeScript, Zod request validation, Helmet, CORS allowlist, `express-rate-limit`, `sanitizeNoSql` middleware |
| **Authentication & Sessions** | `bcryptjs` (cost 12), JWT (`jsonwebtoken`) with `tokenVersion` revocation, `POST /api/auth/logout`, SHA-256 hashed OTPs |
| **Authorization & RBAC** | `authenticate`, `authorize`, `requirePermission` (`SUPER_ADMIN`, `ADMIN`, `SUPPORT_ADMIN`, `FINANCE_ADMIN`, `FORM_BUILDER`, `APPROVER`, `VIEWER`, `USER`) |
| **Database** | MongoDB + Mongoose with tenant/owner checks, `SubmissionDedup` atomic uniqueness locks, escaped `$regex` queries |
| **Integrations & Exports** | SSRF guard (`validateWebhookUrl`), HMAC SHA-256 signed webhooks, AES-256-GCM secret encryption, formula-safe CSV/XLSX exports |
| **Frontend** | React + TypeScript, `sanitizeCss`, safe `<img src="data:image/svg+xml...">` QR rendering (zero `dangerouslySetInnerHTML`) |

---

## 3. Vulnerabilities Discovered

1. **Insecure OTP Generation, Plaintext Storage & Missing Rate Limiting on Password Reset**
2. **Missing JWT Session Revocation on Logout & Password Reset**
3. **`User.toJSON` Exposed `resetToken` and `resetTokenExpiry` Fields**
4. **Hardcoded Fallback JWT & Encryption Secrets in Production**
5. **Private Template IDOR (`favorite`, `duplicate`, `use`)**
6. **Information Disclosure in 403 Authorization Error Messages**
7. **CSV & XLSX Formula Injection in Submissions & Print History Exports**
8. **Unescaped `$regex` Search Queries (ReDoS Risk)**
9. **Insufficient File Upload Extension, Path Traversal & MIME Restrictions**
10. **Turnstile CAPTCHA Fail-Open Fallback in Production & Unthrottled Form Password Verification**
11. **Missing `urlencoded` Body Size Limit & Explicit HSTS / Referrer-Policy Headers**
12. **Client `dangerouslySetInnerHTML` Usage for QR SVG Rendering**
13. **Dependency Vulnerabilities (`npm audit`)**

---

## 4. Severity Classification

| ID | Finding | Severity | Status |
| --- | --- | --- | --- |
| SEC-01 | Plaintext OTP + `Math.random()` + no rate limit on `/forgot-password` & `/reset-password` | **Critical** | Fixed |
| SEC-02 | Hardcoded fallback `JWT_SECRET` / `"fallback-key"` allowed in production | **Critical** | Fixed |
| SEC-03 | `User.toJSON` did not strip `resetToken` / `resetTokenExpiry` | **High** | Fixed |
| SEC-04 | No JWT revocation (`tokenVersion`) on `/logout` or `/reset-password` | **High** | Fixed |
| SEC-05 | Private Template IDOR on `/favorite`, `/duplicate`, `/use` | **High** | Fixed |
| SEC-06 | Dangerous file extensions (`.exe`, `.svg`, `.html`) & path traversal (`..`) allowed when `acceptedTypes` unset | **High** | Fixed |
| SEC-07 | CSV/XLSX formula injection in `/submissions/export` and `/print-history/export` | **High** | Fixed |
| SEC-08 | Turnstile CAPTCHA fell back to `token.length >= 6` even in `production` | **High** | Fixed |
| SEC-09 | Unescaped `$regex` search parameters (ReDoS) across forms, submissions, admin users, print history | **Medium** | Fixed |
| SEC-10 | 403 responses leaked expected roles (`auth.middleware.ts`) and `formOwner` ID (`versions.routes.ts`) | **Medium** | Fixed |
| SEC-11 | `POST /public/forms/:slug/verify-password` lacked rate limiting | **Medium** | Fixed |
| SEC-12 | `express.urlencoded` lacked `limit: "10mb"`; Helmet lacked explicit production `hsts` & `referrerPolicy` | **Medium** | Fixed |
| SEC-13 | `dangerouslySetInnerHTML` for QR SVG in `FormAccessAutomationPage.tsx` | **Low** | Fixed |
| SEC-14 | `npm audit` vulnerabilities (`client`: `axios` resolved; `server`: `body-parser`/`ip-address` resolved; `xlsx` & dev `nodemon`/`minimatch` remain) | **Medium** | Partially Fixed / Mitigated |

---

## 5. Vulnerable Files and Locations

- `server/src/modules/auth/auth.routes.ts` — `/register`, `/login`, `/forgot-password`, `/reset-password`, new `/logout`
- `server/src/models/User.model.ts` — `userSchema` (`tokenVersion`) and `toJSON.transform`
- `server/src/middleware/auth.middleware.ts` — `authenticate` (`tokenVersion` check & `!dbUser` rejection) and `authorize` (403 message)
- `server/src/config/index.ts` — `jwtSecret` production enforcement
- `server/src/utils/crypto.ts` — removed `"fallback-key"` fallback
- `server/src/modules/templates/templates.routes.ts` — `/:id/favorite`, `/:id/duplicate`, `/:id/use`
- `server/src/modules/versions/versions.routes.ts` — `/:id/versions` and `/:id/versions/:versionId` 403 messages
- `server/src/modules/forms/forms.routes.ts` — `GET /api/forms` search `$regex`
- `server/src/modules/submissions/submissions.routes.ts` — `buildSubmissionFilter` search `$regex` and CSV/XLSX export
- `server/src/modules/access-automation/access-automation.routes.ts` — `buildPrintHistoryFilter` search `RegExp` and `/print-history/export` CSV
- `server/src/modules/super-admin/admin.routes.ts` — `GET /api/admin/users` search `$regex`
- `server/src/utils/submission-validation.ts` — file/image upload validation
- `server/src/modules/public/public.routes.ts` — `verifyCaptchaToken` and `POST /forms/:slug/verify-password`
- `server/src/app.ts` — `helmet` and `express.urlencoded` configuration
- `client/src/features/access-automation/pages/FormAccessAutomationPage.tsx` — QR SVG rendering

---

## 6. Root Cause Analysis

1. **Auth & Session Lifecycle**: Password reset used `Math.random()` (non-CSPRNG), stored the raw 6-digit OTP in `User.resetToken`, and had no rate limiter, making 6-digit OTPs brute-forceable. Additionally, `User` lacked a `tokenVersion` counter, so stolen or pre-reset JWTs remained valid until natural expiration.
2. **Authorization & Data Exposure**: `templates.routes.ts` checked `Template.findById(id)` without verifying `isPublic` or ownership on `favorite`/`duplicate`/`use`. `auth.middleware.ts` and `versions.routes.ts` interpolated internal role lists and owner IDs into 403 error strings.
3. **Input & Export Sanitization**: Search filters passed raw query strings into MongoDB `$regex` / `new RegExp()`, and spreadsheet exports serialized user-controlled strings beginning with `=`, `+`, `-`, `@` directly into CSV/XLSX cells.
4. **Upload & CAPTCHA Guards**: `submission-validation.ts` only checked extensions when `acceptedTypes` was configured on the field, leaving unconfigured file fields open to dangerous extensions (`.exe`, `.svg`, `.html`) or `../` filenames. `verifyCaptchaToken` fell back to `token.length >= 6` regardless of `NODE_ENV`.

---

## 7. Fixes Implemented

1. **Cryptographic OTP & Session Revocation**:
   - Switched OTP generation to `crypto.randomInt(100000, 1000000)`, stored SHA-256 hashes in `resetToken` with a 15-minute expiry, and applied `authLimiter` to `/forgot-password` and `/reset-password`.
   - Added `tokenVersion` to `User.model.ts`, embedded it in JWTs, validated it in `authenticate`, incremented it on `/reset-password` and `POST /api/auth/logout`, and stripped `resetToken`, `resetTokenExpiry`, and `__v` in `User.toJSON`.
2. **Secrets & Config Hardening**:
   - `server/src/config/index.ts` now throws on startup in `production` if `JWT_SECRET` is missing or `"changeme-super-secret"`, and `server/src/utils/crypto.ts` derives keys strictly from `config.jwtSecret`.
3. **Access Control & Anti-Enumeration**:
   - Enforced `template.isPublic || isPrivileged || template.createdBy === req.user.id` on `favorite`, `duplicate`, and `use` in `templates.routes.ts`.
   - Replaced role-leaking and owner-ID-leaking 403 messages in `auth.middleware.ts` and `versions.routes.ts` with generic authorization errors.
4. **Injection, Export & Upload Hardening**:
   - Added `server/src/utils/sanitize.ts` with `escapeRegex()` and `sanitizeSpreadsheetCell()`, applied across `forms.routes.ts`, `submissions.routes.ts`, `access-automation.routes.ts`, and `admin.routes.ts`.
   - Hardened `submission-validation.ts` to block path-traversal filenames (`/`, `\`, `..`), dangerous extensions (`.exe`, `.bat`, `.sh`, `.html`, `.svg`, `.php`, `.js`, etc.), unsafe `data:image/svg+xml` / `data:text/html` URLs, and non-raster `image` MIME types.
5. **Public Endpoint, Headers & Frontend Hardening**:
   - Added `publicSubmitLimiter` to `POST /api/public/forms/:slug/verify-password` and made `verifyCaptchaToken` fail closed in `production` when `TURNSTILE_SECRET_KEY` is absent.
   - Configured `helmet` with `referrerPolicy: { policy: "strict-origin-when-cross-origin" }` and production `hsts`, and bounded `express.urlencoded` with `limit: "10mb"`.
   - Replaced `dangerouslySetInnerHTML` in `FormAccessAutomationPage.tsx` with a safe `<img src={data:image/svg+xml;utf8,...} />`.

---

## 8. Security Improvements

- **Zero `dangerouslySetInnerHTML` in `client/src`**.
- **Immediate JWT invalidation** upon logout or password reset via `tokenVersion`.
- **Consistent SSRF protection** on webhook creation (`validateWebhookUrl` blocking loopback, link-local metadata `169.254.169.254`, and private CIDRs).
- **Spreadsheet formula neutralization** across both CSV and XLSX response exports and print-history CSV exports.

---

## 9. Tests Performed

### Backend (`d:\FormBuilder\server`)
- `npm run typecheck` (`tsc --noEmit`): **Passed (0 errors)**
- `npm run spellcheck` (`cspell "src/**/*.ts"`): **Passed (59 files checked, 0 issues)**
- `npm test` (`vitest run`): **5 test files, 30 tests passed**:
  - `tests/production.test.ts` (6 tests)
  - `tests/print.test.ts` (5 tests)
  - `tests/access-automation.test.ts` (5 tests)
  - `tests/audit.test.ts` (4 tests)
  - `tests/security.test.ts` (10 new security regression tests covering `toJSON` secret stripping, hashed OTP reset + session revocation, `/logout` revocation, private template IDOR, cross-user form/version 403 non-leakage, RBAC escalation denial, CSV formula injection neutralization, dangerous file upload & traversal rejection, webhook SSRF blocking, and ReDoS-safe regex search)

### Frontend (`d:\FormBuilder\client`)
- `npm run typecheck` (`tsc -b --noEmit`): **Passed (0 errors)**
- `npm run lint` (`oxlint`): **Passed (162 files, 0 warnings, 0 errors)**
- `npm run spellcheck` (`cspell "src/**/*.{ts,tsx,css}"`): **Passed (162 files, 0 issues)**
- `npm run test` (`vitest run`): **Passed**
- `npm run build` (`tsc -b && vite build`): **Passed**

---

## 10. Before vs After Results

| Check | Before Audit | After Fixes |
| --- | --- | --- |
| `client` `npm audit` | 2 vulnerabilities (`axios` high + moderate) | **0 vulnerabilities** (`npm audit fix` updated dependencies) |
| `server` `npm audit` | `body-parser` (high), `ip-address` (moderate), `nodemon`/`minimatch` (moderate), `xlsx` (high) | `body-parser` & `ip-address` **fixed**; 3 remaining (`minimatch` via dev-only `nodemon`; `xlsx` has no upstream fix, mitigated by export-only cell sanitization and never parsing untrusted XLSX files) |
| `User.toJSON` secret fields | `resetToken` & `resetTokenExpiry` exposed | **Stripped** |
| Password reset OTP | `Math.random()`, plaintext DB, 1h TTL, no rate limit | **`crypto.randomInt`, SHA-256 hashed, 15m TTL, `authLimiter`** |
| JWT revocation | None | **`tokenVersion` + `POST /api/auth/logout`** |
| Private template IDOR | Any user could favorite/duplicate/use | **Blocked (`403`)** |
| CSV/XLSX formula export | Unescaped formula prefixes | **Neutralized with leading `'`** |
| Client `dangerouslySetInnerHTML` | 1 occurrence (`FormAccessAutomationPage.tsx`) | **0 occurrences** |

---

## 11. Residual Risks & Recommendations

1. **`xlsx` (SheetJS) Dependency**: `xlsx` has known upstream advisories (`GHSA-4r6h-8v6p-xvw6`, `GHSA-5pgg-2g8v-p4x9`) with no fix published on npm. Never pass untrusted user-uploaded `.xlsx` files into `XLSX.read()` on the server; consider migrating export generation to `exceljs` in a future release.
2. **Dev-Only `nodemon` / `minimatch`**: Only affects local development (`devDependencies`), not production runtime; can be resolved by updating `nodemon` or running `tsx` directly.
3. **Production Environment Variables**: Ensure `JWT_SECRET`, `ALLOWED_ORIGINS`, `TURNSTILE_SECRET_KEY`, and database credentials are configured in the deployment environment before starting with `NODE_ENV=production`.
