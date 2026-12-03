# Radiantilyk EMR — January 2027 Launch Checklist

**Target Go-Live:** January 2027  
**Baseline:** Read-Only Audit Completed December 3, 2026  
**Rule:** Do not promote to production or import real patient PHI until every `[CRITICAL]` gate in Phases 0–4 is signed off.

---

## Phase 0 — Immediate Infrastructure & Security Triage (Week 1)
- [ ] **[CRITICAL] Restore / Provision Production Runtime & DB:** Verify Railway (or target AWS ECS/RDS) backend deployment and MySQL/PostgreSQL connectivity; resolve HTTP 404 on backend URL and closed DB proxy connection (`acela.proxy.rlwy.net:29435`). *(Owner: DevOps / Engineering)*
- [ ] **[CRITICAL] Decide Database Engine Alignment:** Confirm whether production runs on MySQL 8 (matching `prisma/schema.prisma`) or migrate Prisma schema/migrations to PostgreSQL 16 (AWS RDS) as specified in `MEMORY.md`. *(Owner: Engineering / DevOps)*
- [ ] **[CRITICAL] Lock Down `tableCompatibility.routes.ts`:** Remove unauthenticated `GET/POST/PATCH/DELETE` handlers, dynamic Prisma model fallback, hard deletes, fake `201` responses, and mock `'valid-*'` consent tokens. *(Owner: Engineering)*
- [ ] **[CRITICAL] Fix `AuthService.login` Auto-Provisioning:** Remove automatic user creation/reactivation for unlinked or soft-deleted `PatientProfile` / `StaffProfile` rows (`auth.service.ts:74-198`). *(Owner: Engineering)*
- [ ] **[CRITICAL] Fix Patient Amendment Auth Bug:** Move `POST/GET /patient/amendment-requests` below `router.use(authenticate)` in `patient.routes.ts`. *(Owner: Engineering)*
- [ ] **[CRITICAL] Fix Frontend `npm install`:** Align `vite` and `@vitejs/plugin-react-swc` versions in `Loveble-Frotend/package.json` and remove `pg` from frontend dependencies; verify clean `npm ci && npm run build`. *(Owner: Engineering)*

---

## Phase 1 — Client Credentials, BAAs & Policy Decisions (Weeks 1–2)
- [ ] **Execute & Store BAAs:** Obtain signed BAAs for Cloud/DB host, AWS S3, Redis host, Email provider (Resend or Google Workspace), SMS/CRM provider (GoHighLevel with HIPAA add-on and/or Twilio), AI Scribe provider (OpenAI if enabled), and Stripe (if PHI touches Stripe). Upload executed BAAs to `Vendor` / `VendorBaa`. *(Owner: Client / Privacy Officer)*
- [ ] **Provide Production Credentials:**
  - [ ] Live Stripe keys (`STRIPE_SECRET_KEY`, `VITE_PAYMENTS_CLIENT_TOKEN`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_TERMINAL_LOCATION`). *(Owner: Client)*
  - [ ] GoHighLevel HIPAA-enabled API credentials (or confirm Twilio credentials). *(Owner: Client)*
  - [ ] Resend API key + verified clinic sending domain (`EMAIL_FROM`), or Google Workspace SMTP/OAuth credentials. *(Owner: Client)*
  - [ ] Google Cloud OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`). *(Owner: Client / Engineering)*
  - [ ] AWS S3 bucket + IAM credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `AWS_REGION`). *(Owner: DevOps / Client)*
  - [ ] OpenAI BAA API key (or confirm AI Scribe disabled at launch). *(Owner: Client)*
- [ ] **Confirm Business & Clinical Rules:**
  - [ ] Confirm Medical Director vs. Nurse Practitioner prescribing permissions (`POST /clinical/prescriptions`). *(Owner: Medical Director)*
  - [ ] Confirm SMS reminder provider (GHL vs. Twilio) and approve PHI-safe SMS/Email message wording. *(Owner: Privacy Officer / Client)*
  - [ ] Confirm production frontend & API custom domains and configure DNS (HTTPS, SPF/DKIM/DMARC, Apple Pay verification). *(Owner: Client / DevOps)*
  - [ ] Confirm legacy EMR export format, historical scope, and missing-email patient rule. *(Owner: Client)*

---

## Phase 2 — Core Engineering & Integration Remediation (Weeks 2–4)
- [ ] **Enforce Production MFA & Remove Demo Bypasses:**
  - [ ] Remove hardcoded `UAT_DISABLE_MFA: true` / `MFA_ENFORCEMENT_ENABLED: false` in `env.ts`; require real env configuration.
  - [ ] Remove hardcoded `"123456"` MFA bypass in `StaffLogin.tsx` and remove Quick Demo login buttons / `INITIAL_DEMO_ORDERS` / `seedEvents` fallbacks for production.
  - [ ] Wire real TOTP enrollment, login challenge (`factorId`/`challengeId`), and recovery code UI; remove `mfaOk = true` override in layouts.
- [ ] **Enforce RBAC & Session Security:**
  - [ ] Add `requireRoles` to `marketing.routes.ts`; tighten `staff.routes.ts` (`authenticate` on reads, `admin` on `create-with-user`); align `/clinical/prescriptions` RBAC & implement real DB persistence.
  - [ ] Add server-side `Session` validation + `lastActivityAt` idle timeout in `authenticate`; fix `refreshTokens` `sessionId` bug; fix `client.ts` `/staff` refresh skip and `AuthContext` `sessionStorage` override.
  - [ ] Encrypt `StaffProfile.googleRefreshToken` via AES-256-GCM; remove hardcoded fallback crypto keys in `env.ts` and `mfaCrypto.ts`.
  - [ ] Restrict CORS/CSRF `isAllowedOrigin` to exact production domain(s) (remove `*.netlify.app` wildcard).
- [ ] **Implement Live Stripe Checkout & Webhooks:**
  - [ ] Integrate `stripe` SDK for PaymentIntents, SetupIntents, Refunds, and Stripe Terminal.
  - [ ] Add `POST /api/v1/billing/webhook` with `express.raw()` + `stripe.webhooks.constructEvent()` + `WebhookLog` idempotency.
  - [ ] Rewire `StaffCheckout.tsx`, `AdminFinances.tsx`, `MyReceiptsCard.tsx`, `CardOnFile.tsx`, and `usePaymentPolling.ts` to real `/billing/*` endpoints; remove client-side fake-paid fallback (`StaffCheckout.tsx:796`).
- [ ] **Fix Clinical, Inventory, Photo & Calendar Wiring:**
  - [ ] Add backend SOAP draft autosave endpoint and update `useChartDraftAutosave.ts` + `ChartNoteEditor.tsx` to persist to `/clinical/soap-notes` (remove `localStorage.rka_demo_*` fallbacks).
  - [ ] Fix `ChartNoteEditor.tsx` lot consumption to call `POST /inventory/usage` instead of `GET /consume_lot`; fix `StaffInventoryBurn.tsx` fields.
  - [ ] Replace `ApiClient.upload` / `createSignedUrl` stubs with real S3 presigned URL flows (`PhotoCaptureFlow.tsx`, `ClientIdDocuments`).
  - [ ] Persist Aesthetic Devices, Presets, Maintenance, GFE create/sign, and Pre/Post-Op instructions in MySQL/Prisma behind authenticated REST routes.
  - [ ] Rewire `GoogleCalendarConnect.tsx` to `/compliance/google-calendar/*` and trigger calendar sync on appointment creation too.
  - [ ] Build GoHighLevel SMS/CRM client (or confirm Twilio) and replace legacy fake-201 routes (`ghl-sync-contact`, `send-sms-via-ghl`, `staff-send-client-invite`).
- [ ] **Deploy BullMQ + Redis Workers:**
  - [ ] Provision managed Redis with TLS + password.
  - [ ] Implement workers for appointment reminders, 30-day AI Scribe audio purge, lot expiry alerts, and CMIA 15-business-day breach deadline tracking (fix 15-calendar vs. 15-business-day calculation).
- [ ] **Clean Logging & Audit Completeness:**
  - [ ] Update `logger.ts` to redact camelCase PHI and avoid plaintext user emails in logs; fix `writeAuditLog` for system-initiated events; add `auditPhiAccess` to missing PHI GET routes.

---

## Phase 3 — Patient Data Migration & Reconciliation (Weeks 4–5)
- [ ] **Audit & Purge Demo/Test Records:** Inspect production DB and remove all `phase1-*`, `@gmail.com` seed users, and test charts/appointments before migration. *(Owner: Engineering)*
- [ ] **Build Server-Side Migration Pipeline:** Implement idempotent import scripts (Patients, Demographics, Comm Preferences, Appointments, Clinical Notes/Signatures, Consents, S3 Documents/Photos, Credits/Balances) with multi-key deduplication and dry-run quarantine reporting. *(Owner: Engineering)*
- [ ] **Dry-Run in Staging:** Import anonymized/sample export into staging DB + S3; verify chart rendering, appointment history, consent PDFs, and zero account-takeover exposure. *(Owner: Engineering / Client)*
- [ ] **Production Cutover Migration:** Freeze legacy EMR writes, export final delta, run production migration, and verify 100% row & file count reconciliation. *(Owner: Engineering / Client)*
- [ ] **Patient Portal Onboarding:** Send secure activation / password-setup invites (never plaintext permanent passwords) once verified. *(Owner: Client / Front Desk)*

---

## Phase 4 — Testing, Security & HIPAA/CMIA Verification (Week 6)
- [ ] **Automated Test Suite:** Write and pass backend integration tests (Auth, MFA, RBAC, double-booking, SOAP immutability/cosign, Stripe webhooks, lot burn, amendments) and frontend E2E smoke tests. *(Owner: Engineering)*
- [ ] **Live Integration Smoke Tests (Production):**
  - [ ] Live Stripe $1.00 charge -> webhook `WebhookLog` -> receipt -> full refund.
  - [ ] Live SMS reminder & Email delivery to test inbox/phone (confirming PHI-safe content).
  - [ ] Live Google Calendar OAuth connect + create/reschedule/cancel sync.
  - [ ] Live S3 document/photo upload + presigned download verification.
- [ ] **Backup & Restore Drill:** Configure automated daily encrypted DB snapshots (with cross-region copy) and perform 1 documented restore test. *(Owner: DevOps)*
- [ ] **Workforce Onboarding & Compliance Sign-Off:**
  - [ ] Enroll TOTP MFA for 100% of staff/admin/provider accounts.
  - [ ] Complete staff HIPAA training acknowledgments and `HipaaItDevice` encryption/screen-lock register.
  - [ ] Confirm Privacy Officer & Medical Director sign-off on policies, NPP version, and breach response runbook. *(Owner: Privacy Officer / Medical Director)*

---

## Phase 5 — January 2027 Launch & Post-Launch Monitoring
- [ ] Switch DNS / production frontend & API to live domains; verify TLS 1.2+/HSTS and `/health` returning `200 OK`.
- [ ] Monitor `logs/error.log`, `audit_logs`, `phi_access_logs`, `webhook_logs`, and BullMQ dead-letter/failed jobs daily for the first 14 days.
- [ ] Conduct 30-day post-launch security & audit log review with Privacy Officer.
