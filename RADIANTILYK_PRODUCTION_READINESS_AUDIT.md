# Radiantilyk EMR — January 2027 Production Readiness Audit

**Audit Date:** December 3, 2026  
**Target Production Launch:** January 2027  
**Audit Type:** Strictly Read-Only Technical, Security, Integration & Operational Audit  
**Repositories Audited:**
- Backend: `loveble backend/` (Node.js + Express + TypeScript + Prisma ORM)
- Frontend: `Loveble-Frotend/` (React + Vite + TypeScript + Tailwind/shadcn)

> [!CAUTION]
> **OVERALL VERDICT: NOT READY FOR PRODUCTION LAUNCH.**  
> While the system contains substantial schema design, UI screens, and core Express service modules, **critical authentication/RBAC bypasses, unimplemented third-party payment/CRM/worker integrations, disabled MFA, broken frontend-to-backend wiring (`tableService` / `localStorage` fallbacks), unreachable live Railway/MySQL deployment endpoints, and missing patient data migration tooling** prevent safe clinical or production use without remediation.

> [!IMPORTANT]
> **Compliance Disclaimer:** This document is a technical and operational engineering audit. It does **not** certify legal or regulatory compliance with HIPAA, HITECH, PCI-DSS, or the California Confidentiality of Medical Information Act (CMIA). Formal compliance requires legal/privacy review, executed Business Associate Agreements (BAAs), finalized clinic policies, penetration testing, and operational validation.

---

## Executive Summary of Critical Blockers

1. **Unauthenticated PHI & Hard-Delete Backdoor (`loveble backend/src/routes/tableCompatibility.routes.ts`):** Mounted on `/api` and `/api/v1` with **zero authentication or role checks**. Allows unauthenticated `GET`, `POST`, `PATCH`, and **hard `DELETE`** operations on patient profiles (`patient_profiles`/`client_profiles`), `users`, `appointments`, `phi_access_log`, `audit_logs`, `breach_reports`, and dynamic Prisma models.
2. **Account Takeover / Auto-Provisioning on Login (`loveble backend/src/services/auth.service.ts:74-198`):** If a `PatientProfile` or `StaffProfile` exists without a linked `User` (or if a `User` was soft-deleted), submitting `POST /api/v1/auth/login` with that email and **any arbitrary password** creates/reactivates a `User` with the attacker's password and logs them in.
3. **MFA Completely Disabled & Bypassable:** Backend `loveble backend/src/config/env.ts:96-99` hardcodes `UAT_DISABLE_MFA: true` and `MFA_ENFORCEMENT_ENABLED: false` (ignoring `.env`). Frontend `StaffLogin.tsx:221` includes a universal `"123456"` MFA bypass, `StaffLayout.tsx`/`AdminLayout.tsx` force `mfaOk = true`, and neither login screen passes `factorId`/`challengeId` or runs real enrollment.
4. **Live Stripe & GoHighLevel Integrations Not Implemented:** `stripe` SDK is installed in backend `package.json` but **never imported or called** in `src/` (no PaymentIntents, no webhooks, no signature verification, no Terminal). GoHighLevel (GHL) has **zero backend implementation** (`SmsService` uses Twilio instead, with empty credentials). Frontend `StaffCheckout.tsx` queries nonexistent `sales` tables and treats checkouts as paid client-side even when API calls fail.
5. **Live Deployment & Database Connectivity Down:** Both configured Railway backend URLs (`sonu-loveable-backend-production-c452.up.railway.app` and `sonulovablebackend-production.up.railway.app`) returned **HTTP 404 Not Found**, and the Railway MySQL proxy (`acela.proxy.rlwy.net:29435`) closed connections (`Server has closed the connection`) during read-only inspection.
6. **Frontend Dependency Conflict & Missing Tests:** `Loveble-Frotend/package.json` fails `npm install` (`ERESOLVE` between `vite@^8.1.5` and `@vitejs/plugin-react-swc@^3.11.0`, which supports Vite `^4–^7`). Backend has **0 automated tests**; frontend has only **2 test files** (one trivial, one mocked hook test).

---

## 1. Existing Feature Verification

Classification legend:
- **Fully implemented and tested**
- **Implemented but not tested**
- **Partially implemented**
- **Not implemented**
- **Blocked by missing credentials**

| # | Feature | Classification | Key Evidence & Gaps |
|---|---------|----------------|---------------------|
| 1 | Patient registration, login and profiles | **Partially implemented** | Backend has `POST /patients`, `/patient-accounts`, `/appointments/public-booking`, and `GET /patient/me`, **but no self-registration route** (`/auth/register` missing) and no `PATCH /patient/me`. Critical auto-provisioning bug in `AuthService.login` (`auth.service.ts:74-198`). Frontend `PatientAuth.tsx` has a hardcoded "Quick Demo User" button; `StaffClients.tsx` falls back to `localStorage.rka_demo_clients`. |
| 2 | Appointment booking and scheduling | **Partially implemented** | Backend `AppointmentService` + `availability.routes.ts` (`SELECT ... FOR UPDATE` overlap protection, `ClinicBookingHours`, `ClinicHoliday`) are implemented without automated tests. Frontend `Book.tsx` & `SlotPicker.tsx` fall back to fake 180-day slots and `localStorage.rka_demo_appointments`. `StaffCalendar`/`StaffInbox` swallow API errors and mix `localStorage`. |
| 3 | Front desk check-in | **Partially implemented** | Backend `POST /appointments/:id/status` enforces `CONFIRMED -> CHECKED_IN -> IN_PROGRESS -> COMPLETED` for `admin`/`front_desk`. However, frontend `StaffToday.tsx:844-876` and `StaffCheckout.tsx:298` call legacy `PATCH /appointments` via unauthenticated `tableCompatibility.routes.ts`, bypassing state-machine validation and writing to `localStorage`. |
| 4 | Clinical SOAP notes and auto-saving | **Partially implemented** | Backend `SoapNote` + `SoapNoteVersion` CRUD exists (untested), **but backend auto-save/draft endpoint is NOT implemented** (`CreateSoapNoteSchema` requires all 4 fields non-empty; `updateSoapNote` creates a version row on every `PATCH`). Frontend `useChartDraftAutosave.ts` stores drafts only in an in-memory `Map` (lost on refresh), and `ChartNoteEditor.tsx` bypasses `/clinical/soap-notes` to call legacy `clinical_notes` + `localStorage.rka_demo_clinical_notes`. |
| 5 | Injectable treatment tracking | **Partially implemented** | Backend `POST /inventory/usage` atomically creates `TreatmentUsage`, deducts `InventoryLot.quantity`, and logs `InventoryMovement` (with expired/insufficient lot guards). Frontend `InjectionTreatmentRecord.tsx` provides anatomical mapping and tox guardrails, **but `ChartNoteEditor.tsx:1567-1577` calls broken `(apiQuery as any)("consume_lot", ...)` (`GET /consume_lot` no-op) instead of `POST /inventory/usage`**. |
| 6 | Clinical note signing and co-signing | **Partially implemented** | Backend `sign-own`, `cosign`, `reject`, `addendum`, `cosign-queue`, and `md-compliance` routes exist (untested). **Gaps:** `/clinical/prescriptions` & `/approve` use `requireRoles('nurse_practitioner')` instead of `medical_director` and return hardcoded stub JSON (`clinical.controller.ts:138-148`); frontend `StaffOrders.tsx` is `localStorage`-only; `StaffCosignQueue` & `clinicalService.getMdComplianceReport` use `localStorage`/mock fallbacks. |
| 7 | Consent forms, NPP and GFE | **Partially implemented** | Backend `/consents/*` and `/patient/npp-status` / `/patient/npp-acknowledge` are implemented (untested). **Gaps:** Public `tableCompatibility.routes.ts:740,1320` accepts mock `'valid-*'` consent tokens; pre-op/post-op instructions live in browser `window.__INSTRUCTIONS_STORE` and backend in-memory objects; GFE lacks dedicated `/clinical/gfe` create/sign REST endpoints (relying on `tableCompatibility` + `localStorage.rka_demo_gfe_records`). |
| 8 | Invoices and Stripe payments | **Partially implemented** | Backend `BillingService` persists `Invoice`, `Payment`, `Refund`, `PatientCredit`, `NoShowCharge` in MySQL, **but Stripe SDK is never imported or called** (no PaymentIntent, Terminal, webhook, or signature verification; `WebhookLog` unused). Frontend `billingService.ts` is completely unused; `StaffCheckout.tsx` queries nonexistent `sales` tables and marks card/cash checkouts paid client-side even on error; `CardOnFile` falls back to `DemoCardForm`. |
| 9 | Patient medical record exports | **Partially implemented** | Backend `GET /patient/export-medical-record` + `PhiExportAudit` works for authenticated patients (JSON response), and frontend `DownloadRecordsCard.tsx` generates a client-side PDF via `jsPDF`. **Gaps:** No automated tests; no staff/admin chart export endpoint; `jszip`, S3 export archival (`fileKey` is always `null`), and ZIP bundle export are unimplemented; `note_body` exports only one SOAP section (`n.objective || n.subjective || ...`). |
| 10 | Chart amendment requests | **Partially implemented** | Staff review (`GET/PATCH /clinical/amendment-requests`) is implemented and wired in `StaffClinical.tsx`. **Critical bug:** Patient routes (`POST/GET /patient/amendment-requests` in `patient.routes.ts:40-58`) are registered **before `router.use(authenticate)` (line 81)**, causing permanent `401 Authentication required` when patients submit or view amendments. |
| 11 | Audit logs and role-based permissions | **Partially implemented** | Core `authenticate` + `requireRoles` + `auditPhiAccess` + `writeAuditLog` exist, **but are severely undermined by:** (a) unauthenticated `tableCompatibility.routes.ts` exposing `phi_access_log`, `audit_logs`, `patient_profiles`, and hard `DELETE`; (b) `marketing.routes.ts` missing `requireRoles`; (c) `staff.routes.ts` using `optionalAuth` on reads and `STAFF_ROLES` on `create-with-user`; (d) `writeAuditLog` skipping `'system'`/`'public'` callers; (e) `AdminAuditReport.tsx` falling back to hardcoded `seedEvents`. |
| 12 | Two-factor authentication | **Partially implemented** | Full TOTP + AES-256-GCM + recovery-code backend exists (`mfa.service.ts`, `mfa.routes.ts`), **but is disabled** by hardcoded `UAT_DISABLE_MFA: true` & `MFA_ENFORCEMENT_ENABLED: false` in `env.ts:96-99`. Frontend `StaffLogin.tsx:221` has a hardcoded `"123456"` bypass, never populates `factorId`/`challengeId`, never calls `mfa.enroll()`, and layouts force `mfaOk = true`. |
| 13 | Automatic logout | **Partially implemented** | Frontend `useIdleLogout.ts` implements 14m warning + 15m logout on staff/admin portals (tested with mocked `authService`). **Gaps:** `client.ts:152` skips silent refresh on `/staff` endpoints; `AuthContext.tsx:168-171` suppresses `rka_session_expired` when `rka_tab_session_user` exists in `sessionStorage`; **backend has zero session idle tracking**, `authenticate` never checks `Session` revocation/expiry, and `refreshTokens` sets wrong `sessionId` (`auth.service.ts:425`). |
| 14 | Device and inventory tracking | **Partially implemented** | Backend `/compliance/hipaa-devices` (`HipaaItDevice`) and `/inventory/*` (`Product`, `InventoryLot`, `InventoryMovement`, `TreatmentUsage`) work on backend/frontend. **Gaps:** Aesthetic devices/presets/maintenance in `tableCompatibility.routes.ts` use **in-memory arrays** lost on restart with no auth; `LotExpiryTracking` alerts have no active worker; `StaffInventoryBurn.tsx` reads wrong field `l.quantity` and hardcodes `consumed = 0`. |

---

## 2. Third-Party Integrations Audit

### 2.1 GoHighLevel (GHL) — SMS Reminders & CRM
- **Code Status:** **NOT IMPLEMENTED.** Search across all of `loveble backend/src/` found zero GHL API calls, zero GHL webhooks, and zero GHL environment variables. The only backend reference is a hardcoded vendor name `"Twilio / GHL (SMS Communications)"` in `tableCompatibility.routes.ts:27`.
- **Actual Backend SMS Implementation:** `loveble backend/src/services/sms.service.ts` integrates with **Twilio** (`https://api.twilio.com/2010-04-01/Accounts/.../Messages.json`) using `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE_NUMBER` — all three are **empty** in `loveble backend/.env`.
- **Frontend Legacy Calls:** `StaffClients.tsx` (`ghl-sync-contact`), `StaffAppointmentDetail.tsx` (`ghl-sync-contact`), and `AdminToxFollowup.tsx` (`send-sms-via-ghl`) POST to legacy endpoint names that hit `tableCompatibility.routes.ts:1736` and return **fake `201` success** without sending anything.
- **No Automated Reminder Scheduler:** `queue.service.ts` defines `APPOINTMENT_REMINDER` and `SMS_SEND` queues, but **no BullMQ workers or cron jobs exist** to trigger appointment reminders.
- **HIPAA & BAA Requirements for GoHighLevel:**
  - Standard GoHighLevel accounts **do not** include HIPAA compliance or a BAA by default.
  - Sending appointment reminders containing patient name + clinic + date/time + service via SMS/CRM involves PHI.
  - Before any PHI or appointment data touches GHL: (1) the client must verify their GHL subscription includes the official **HIPAA Compliance add-on**, (2) execute a formal **BAA with HighLevel**, (3) verify whether GHL's underlying SMS carrier (LC Phone / Twilio subaccount) is covered under that BAA, and (4) restrict SMS payloads to minimal/neutral reminders without clinical procedure details (note `SmsService.sendAppointmentReminderSMS` currently embeds `patientName` and `serviceName` on line 286).

### 2.2 Stripe — Live Payment Processing
- **Code Status:** **NOT IMPLEMENTED on Backend; Gated/Mocked on Frontend.**
- **Backend Findings:**
  - `"stripe": "^17.4.0"` is in `package.json`, and `STRIPE_SECRET_KEY` (set to a test key in `.env`) + `STRIPE_WEBHOOK_SECRET` (placeholder in `.env`) + `STRIPE_TERMINAL_LOCATION` (empty in `.env`, unread in `env.ts`) exist.
  - `stripe` is **never imported or invoked** anywhere in `loveble backend/src/`.
  - Missing backend functionality: PaymentIntent creation, SetupIntent / Customer / PaymentMethod vaulting, Stripe Terminal connection tokens & reader actions, Stripe Refund API calls, `POST /api/v1/billing/webhook` endpoint with `express.raw()` + `stripe.webhooks.constructEvent()` signature verification, and `WebhookLog` idempotency handling.
- **Frontend Findings:**
  - `Loveble-Frotend/.env.production` has `VITE_PAYMENTS_CLIENT_TOKEN` **commented out** (and `.env.development` has a test publishable key).
  - `CardOnFile.tsx` requires `VITE_USE_LIVE_STRIPE === "true"` (not defined anywhere), so it **always renders `<DemoCardForm>`** (`4242...` fake IDs).
  - `StaffCheckout.tsx` calls legacy `pos-create-or-get-sale`, `pos-update-sale`, `pos-finalize-sale` (all routed to `BillingController.checkoutTransaction`, which ignores Stripe) and `usePaymentPolling.ts` calls no-op stubs.
- **Account / Compliance Requirements:** Live Stripe keys (`STRIPE_SECRET_KEY`, `VITE_PAYMENTS_CLIENT_TOKEN`, `STRIPE_WEBHOOK_SECRET`), Stripe Terminal reader registration & `STRIPE_TERMINAL_LOCATION`, Apple Pay domain verification (`public/.well-known/apple-developer-merchantid-domain-association` exists), strict exclusion of clinical PHI from Stripe metadata, and verification of Stripe's Healthcare/BAA eligibility if any PHI touches Stripe receipts/customers.

### 2.3 Google — Email Notifications
- **Code Status:** **Google/Gmail NOT implemented; Resend implemented (missing key).**
- **Findings:**
  - Zero Gmail API, Google Workspace SMTP, or Nodemailer integrations exist in `loveble backend/src/`.
  - `loveble backend/src/services/email.service.ts` uses **Resend** (`https://api.resend.com/emails`) via `RESEND_API_KEY` (currently **empty** in `.env`) and `EMAIL_FROM` (defaults to `noreply@bookrka.com` in `env.ts:80`).
  - Frontend `emailService.ts` is unused; marketing/invite triggers call legacy paths (`staff-send-client-invite`, `staff-bulk-invite-clients`, `send-consent-reminders`, `send-post-op-instructions`, `run-marketing-campaign`) that hit `tableCompatibility.routes.ts:1736` and return **fake `201` without sending any emails**.
  - **PHI Warning:** `EmailService.sendAppointmentConfirmationEmail` (`email.service.ts:319-354`) embeds `serviceName`, `appointmentDate`, and `patientName` directly in the email subject and HTML body. Transactional email provider **must** have an executed BAA (`Resend` or `Google Workspace` / `AWS SES`) and verified SPF/DKIM/DMARC records on the clinic's domain.

### 2.4 Google Calendar — Provider Calendar Synchronization
- **Code Status:** **Partially implemented (1-way sync only); Blocked by missing OAuth credentials.**
- **Backend Findings (`loveble backend/src/services/googleCalendar.service.ts`):**
  - Implements OAuth2 URL generation, token exchange, refresh token flow, and Google Calendar v3 event create/update/delete with PHI-safe neutral titles (`"Appointment — Radiantilyk MedSpa"`).
  - Auto-invoked on `rescheduleAppointment` (`appointment.service.ts:460`) and `cancelAppointment` (`appointment.service.ts:506`), **not** on `createAppointment` or `createPublicBookingRequest`.
  - **Missing Credentials:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` are absent from `.env`, `.env.example`, and `env.ts`. Default `redirectUri` points to `https://app.radiantilykmedspa.com/api/v1/compliance/google-calendar/callback` (`googleCalendar.service.ts:27`).
  - **Security Vulnerability:** `googleRefreshToken` is stored **in plaintext** in `staff_profiles.google_refresh_token` (`googleCalendar.service.ts:91`), violating `schema.prisma:8` column-level AES-256-GCM encryption policy.
  - **Not 2-Way Sync:** No Google Calendar `watch` webhook or inbound free/busy polling exists to block EMR slots when providers add personal/external events.
- **Frontend Findings:**
  - `GoogleCalendarConnect.tsx` calls legacy `staff_google_oauth` and `POST google-oauth-start` instead of `/compliance/google-calendar/auth-url` and `/compliance/google-calendar/status`.
  - `OAuthConsent.tsx` (`/.lovable/oauth/consent`) is a static stub stating *"Google Calendar integration is not configured yet."*
- **Account Requirements:** Google Cloud Console OAuth app (verified for production if external users connect, or Internal under clinic's Google Workspace), Google Workspace BAA executed if any client/location data is synced, and OAuth redirect URI aligned to actual production API domain.

---

## 3. Production Deployment Audit

| Area | Findings & Observed Evidence | Risk |
|---|---|---|
| **Backend Deployment** | Frontend `.env`, `.env.production`, `vite.config.ts`, and `public/_redirects` point to `https://sonu-loveable-backend-production-c452.up.railway.app`. Verification scripts point to `https://sonulovablebackend-production.up.railway.app`. **Both URLs returned HTTP 404 Not Found** during read-only checks on Dec 3, 2026. | **CRITICAL** |
| **Production Database** | `loveble backend/.env` `DATABASE_URL` points to Railway MySQL (`acela.proxy.rlwy.net:29435/railway`). Read-only Prisma connection attempt failed with `Server has closed the connection`. Additionally, `schema.prisma` uses `provider = "mysql"` while comments and `MEMORY.md` specify AWS RDS PostgreSQL 16. | **CRITICAL** |
| **Frontend Build & Dependencies** | `Loveble-Frotend/package.json` fails `npm install` (`ERESOLVE` conflict: `vite@^8.1.5` vs `@vitejs/plugin-react-swc@^3.11.0`, which supports Vite `^4–^7`). `node_modules/vite` is absent locally, and `pg` (`^8.20.0`) is misplaced in frontend `dependencies`. `tsc --noEmit` passes (0 errors) in both repos. | **HIGH** |
| **Environment Variables** | Backend `.env` has: `REDIS_HOST=localhost` (no password, TLS false), empty `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`, empty `RESEND_API_KEY`, empty `TWILIO_*`, test `STRIPE_SECRET_KEY`, placeholder `STRIPE_WEBHOOK_SECRET`, empty `STRIPE_TERMINAL_LOCATION`, `CORS_ORIGIN=localhost`, `MFA_ENFORCEMENT_ENABLED=false` (overridden by `env.ts` anyway), and no `GOOGLE_*` or `OPENAI_API_KEY` vars. `env.ts:105-107` and `mfaCrypto.ts:8` contain hardcoded fallback encryption/HMAC strings. | **CRITICAL** |
| **Authentication & Cookies** | Cookies use `httpOnly: true`, `secure: true`, `sameSite: 'none'` when `env.IS_PRODUCTION` is true. `env.IS_PRODUCTION` auto-detects Railway env vars or `PORT !== '5000'`. However, `AuthService.login` auto-provisions unlinked profiles (`auth.service.ts:74-198`), `sessionId` is corrupted on refresh (`auth.service.ts:425`), and `CORS_ORIGIN` + CSRF check allow **any `*.netlify.app` origin** (`app.ts:32`). | **CRITICAL** |
| **File Storage & Backups** | `s3.service.ts` implements SSE-S3 presigned URLs, but AWS credentials are empty and **frontend `ApiClient.upload` / `createSignedUrl` (`client.ts:297-312`) are fake no-ops** returning `/api/storage/file` (nonexistent route). No automated DB backup script, RDS snapshot schedule, or backup verification exists (`BACKUP_NOTIFICATION` queue has no worker). | **CRITICAL** |
| **Error Handling & Logging** | `errorHandler.ts` masks stack traces in production. `logger.ts` redacts snake_case PHI keys and SSNs, **but does not redact camelCase PHI keys** (`firstName`, `dateOfBirth`) and `logAuthEvent` logs raw user emails in `logs/combined.log` / `logs/audit.log`. | **MEDIUM** |
| **Background Workers (Redis/BullMQ)** | `logs/combined.log` shows `[WARN] [STARTUP] Redis not available`. `queue.service.ts` defines 13 queues, **0 queues/workers are instantiated anywhere in `src/`**. Reminders, 30-day audio purge, lot expiry alerts, and breach deadline alerts do not run. | **HIGH** |
| **Payment Webhook Security** | Zero webhook endpoints exist (`app.ts` mounts `express.json()` globally before routes; no `express.raw()` route exists for Stripe signature verification). | **CRITICAL** |
| **Automated Testing** | Backend: 0 test files, no test runner in `package.json`. Frontend: 2 test files (`example.test.ts` + mocked `useIdleLogout.test.ts`). | **HIGH** |

---

## 4. HIPAA / California CMIA Readiness Assessment

> [!WARNING]
> This section identifies technical and operational gaps relative to HIPAA Security/Privacy Rules and California CMIA. **It does not constitute legal advice or compliance certification.**

| Domain | Implemented Controls | Critical Technical & Operational Gaps |
|---|---|---|
| **PHI Access & Storage** | Dedicated `PhiAccessLog` and `AuditLog` tables; AES-256-GCM encryption utilities; `PhiSanitizer` for email/SMS keywords; soft-delete pattern in core services. | 1. `tableCompatibility.routes.ts` exposes **unauthenticated read/write/hard-delete** of patient profiles, appointments, and audit logs.<br/>2. `AuthService.login` allows unauthenticated account takeover of unlinked `PatientProfile`/`StaffProfile` rows.<br/>3. `localStorage` (`rka_demo_*`) and `sessionStorage` (`rka_tab_session_user`) persist PHI/session metadata in the browser.<br/>4. `EmailService`/`SmsService` send patient name + service name in notifications; `logger.ts` logs plaintext emails and misses camelCase PHI keys. |
| **Encryption (Transit & Rest)** | `helmet` headers, HTTPS cookie `secure: true` in prod, S3 `ServerSideEncryption: 'AES256'`, AES-256-GCM for TOTP secrets. | 1. `StaffProfile.googleRefreshToken` is stored **in plaintext** in DB (`googleCalendar.service.ts:91`).<br/>2. Hardcoded fallback encryption/HMAC secrets exist in `env.ts:105-107` and `mfaCrypto.ts:8`.<br/>3. Live MySQL TLS enforcement (`sslmode`/CA) and RDS/Railway volume encryption at rest are unverified.<br/>4. Redis TLS is `false` in `.env`. |
| **Access Controls (RBAC & MFA)** | Live DB role freshness in `authenticate`; `requireRoles` + `denyFinancialAccessForMD` on core routes; `useIdleLogout` 15-min frontend timer. | 1. **MFA is completely disabled** (`UAT_DISABLE_MFA: true`, `"123456"` bypass).<br/>2. `marketing.routes.ts` allows `patient` users to view patient lists & edit campaigns.<br/>3. `staff.routes.ts` exposes staff directory via `optionalAuth` and allows any staff role on `create-with-user`.<br/>4. `/clinical/prescriptions` uses `nurse_practitioner` instead of `medical_director`.<br/>5. Backend lacks server-side idle timeout enforcement and session revocation checks in `authenticate`.<br/>6. Live demo credential autofill buttons appear on `StaffLogin.tsx` and `PatientAuth.tsx`. |
| **Audit Trails** | `auditPhiAccess`, `writeAuditLog`, `AuthAuditLog`, `SecurityEventLog`, `PhiExportAudit`, `ConsentAuditHistory`. | 1. `writeAuditLog` silently drops logs when `userId` is `'system'` or `'public'`.<br/>2. Several GET/PHI endpoints (`GET /appointments`, `GET /invoices`, `GET /compliance/marketing-recipients`) lack `auditPhiAccess`.<br/>3. `AdminAuditReport.tsx` displays hardcoded `seedEvents` if logs are empty.<br/>4. `tableCompatibility.routes.ts:304-308` returns hardcoded placeholder actor/patient emails on `phi_access_log`. |
| **Business Associate Agreements (BAAs)** | `Vendor` and `VendorBaa` models + `/compliance/vendors` API + `AdminVendors.tsx` UI exist. | `tableCompatibility.routes.ts:25-31` contains legacy hardcoded `"signed"` BAA mock entries (2025–2027). **No executed BAAs** are verified for: Hosting/DB (Railway vs AWS RDS/ECS), AWS S3, Redis host, Resend/SES, Twilio or GoHighLevel (requires HIPAA upgrade), Google Workspace, OpenAI (AI Scribe), or Stripe. |
| **Data Retention & Deletion** | `PatientService.submitCmiaDeletionRequest` checks 7-year retention (`CA H&S §123145`); `ExternalDisclosure` enforces 6-year `retentionUntil`. | 1. `tableCompatibility.routes.ts:2222-2287` executes **unauthenticated hard deletes** on `PatientProfile`, `User`, and `Appointment`.<br/>2. `SCRIBE_AUDIO_PURGE` (30-day raw audio purge) and `PHI_DELETION` BullMQ workers are **not implemented**. |
| **Breach & Incident Response** | `BreachReport` and `SecurityIncident` models, services, and UI exist. | 1. `ComplianceService.createBreachReport` adds 15 **calendar** days (`cmiaDeadline`) instead of 15 **business** days cited in `MEMORY.md` / CA H&S §1280.15.<br/>2. `BREACH_DEADLINE` alert worker is not implemented.<br/>3. Operational incident response runbook, breach notification templates, and Privacy Officer escalation drills need verification. |
