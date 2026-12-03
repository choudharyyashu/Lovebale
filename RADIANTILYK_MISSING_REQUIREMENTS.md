# Radiantilyk EMR — Missing Requirements & Action Summary

**Audit Date:** December 3, 2026  
**Target Production Launch:** January 2027  
**Scope:** Consolidated summary of working capabilities, broken/incomplete functionality, required client credentials, open client decisions, remaining development work, and hard pre-launch gates.

---

## 1. What Is Already Working (Verified in Codebase)

- **Core Database Schema (`loveble backend/prisma/schema.prisma`):** Comprehensive relational schema (2,026 lines) modeling Users, Roles, Permissions, MFA factors/challenges/recovery codes, Patients, Demographics, Allergies, Medications, Appointments, Encounters, SOAP Notes + Versions + Cosign Queue + Addendums, GFE, Consents, Inventory Lots + Movements + TreatmentUsage, Invoices/Payments, HIPAA IT Devices, Security Incidents, Breach Reports, Vendors/BAAs, and Audit Logs.
- **Core Express Architecture & Validation:** TypeScript compiles cleanly (`tsc --noEmit` exits `0` in both backend and frontend). Global Helmet security headers, request IDs, Prisma error masking in production, and Zod request validation are implemented on core `/api/v1/*` routes.
- **Core Scheduling & Overlap Protection:** Backend `AppointmentService` + `availability.routes.ts` (`calculateCentralSlots`, `ClinicBookingHours`, `ClinicHoliday`, `StaffAvailability`, `StaffTimeOff`) with atomic `SELECT ... FOR UPDATE` double-booking prevention.
- **Core Clinical Sign/Cosign & Amendment Backend Logic:** `ClinicalService` implements draft versioning, author signing (`sign-own`), supervising cosign (`cosign`), rejection (`reject`), immutable `NoteAddendum`, MD monthly compliance queue/bulk-sign, and staff amendment review (`reviewAmendmentRequest`).
- **Patient Medical Record JSON + Client PDF Export:** `GET /api/v1/patient/export-medical-record` aggregates patient PHI, logs `PhiExportAudit`, and `DownloadRecordsCard.tsx` generates a client-side PDF via `jsPDF`.
- **NPP Acknowledgment & Compliance Modules:** `/patient/npp-status` & `/patient/npp-acknowledge` work with version tracking; `/compliance/hipaa-devices`, `/compliance/vendors`, `/compliance/incidents`, `/compliance/breach-reports`, and `/compliance/policies` have real REST endpoints and UI wiring.
- **Injectable Lot Inventory Backend:** `POST /api/v1/inventory/usage` atomically deducts lot quantities, blocks expired/insufficient lots, and records `InventoryMovement` + `TreatmentUsage`.
- **Frontend Idle Auto-Logout Hook:** `useIdleLogout.ts` implements the 14-minute warning + 15-minute idle logout timer on staff/admin layouts (verified by mocked unit test `useIdleLogout.test.ts`).

---

## 2. What Is Not Working (Broken, Disabled, or Stubbed)

1. **Live Deployed Backend & Database:** Both Railway backend URLs return **HTTP 404**, and the Railway MySQL proxy (`acela.proxy.rlwy.net:29435`) closes connections.
2. **Frontend `npm install`:** Fails with `ERESOLVE` (`vite@^8.1.5` vs `@vitejs/plugin-react-swc@^3.11.0`).
3. **Authentication & RBAC Enforcement:**
   - `tableCompatibility.routes.ts` exposes **unauthenticated** `GET/POST/PATCH/DELETE` (including hard deletes) on `patient_profiles`, `users`, `appointments`, `phi_access_log`, `audit_logs`, etc.
   - `AuthService.login` (`auth.service.ts:74-198`) allows **account takeover** of unlinked or soft-deleted `PatientProfile`/`StaffProfile` records using any password.
   - `POST/GET /api/v1/patient/amendment-requests` are mounted **before `authenticate`** (`patient.routes.ts:40-58`), always failing with `401`.
   - `marketing.routes.ts` lacks role checks (open to patients); `staff.routes.ts` uses `optionalAuth` on reads and `STAFF_ROLES` on `create-with-user`; `/clinical/prescriptions` uses `nurse_practitioner` instead of `medical_director` and returns stub JSON.
4. **Two-Factor Authentication (MFA):** Hardcoded OFF (`UAT_DISABLE_MFA: true`, `MFA_ENFORCEMENT_ENABLED: false` in `env.ts:96-99`); `StaffLogin.tsx:221` has a `"123456"` bypass; `StaffLayout`/`AdminLayout` force `mfaOk = true`; frontend login never stores `factorId`/`challengeId` or runs enrollment.
5. **Stripe Payments & POS Checkout:** Backend never calls the `stripe` SDK; zero PaymentIntent/Terminal/webhook endpoints exist; frontend `StaffCheckout.tsx` queries nonexistent `sales` tables, marks checkouts paid even when API calls fail (`StaffCheckout.tsx:796`), and `CardOnFile` defaults to `DemoCardForm`.
6. **GoHighLevel (GHL) & Email Notifications:** Zero GHL integration exists; Resend key is empty; legacy frontend calls (`ghl-sync-contact`, `send-sms-via-ghl`, `staff-send-client-invite`, `run-marketing-campaign`) hit `tableCompatibility.routes.ts:1736` and return **fake `201` success** without sending anything.
7. **Google Calendar Sync:** Missing OAuth env vars; `googleRefreshToken` stored in plaintext; frontend `GoogleCalendarConnect.tsx` calls legacy `google-oauth-start` instead of `/compliance/google-calendar/*`; `OAuthConsent.tsx` is a stub; no 2-way sync.
8. **Patient CSV Data Import:** `StaffClients.tsx` posts to `/api/imported_clients`, which hits `tableCompatibility.routes.ts:1736` and returns **fake `201` without writing anything to MySQL**.
9. **Clinical Autosave, Lot Burn & Photo Uploads:**
   - `useChartDraftAutosave.ts` saves only in RAM (lost on refresh); `ChartNoteEditor.tsx` posts to legacy `clinical_notes` + `localStorage` and calls broken `GET /consume_lot` instead of `POST /inventory/usage`.
   - `ApiClient.upload` and `ApiClient.createSignedUrl` (`client.ts:297-312`) are no-op stubs; `PhotoCaptureFlow` calls nonexistent `clinical_photo_meta` / `/api/storage/file`.
10. **Background Workers (BullMQ / Redis):** All 13 queues in `queue.service.ts` have **zero workers** — no appointment reminders, no 30-day AI Scribe audio purge, no lot expiry alerts, no CMIA breach deadline alerts.
11. **Aesthetic Device & Prescription Orders Persistence:** `tableCompatibility.routes.ts` stores aesthetic devices/presets/maintenance and pre/post-op instructions in **in-memory arrays**; `StaffOrders.tsx` stores prescriptions only in `localStorage`.
12. **Automated Testing:** 0 backend tests; only 1 trivial + 1 mocked test on frontend.

---

## 3. What Needs Client Credentials & Third-Party Accounts

| Service / Account | Required Credentials & Configuration | Account-Level / BAA Requirements |
|---|---|---|
| **Production Hosting, DB & Redis** | Production `DATABASE_URL`, `REDIS_HOST`/`PORT`/`PASSWORD` (TLS enabled), hosting credentials (AWS RDS/ECS or Railway HIPAA-eligible plan), production domain SSL/DNS | Executed BAA with cloud/database/cache providers; automated encrypted DB backups & PITR |
| **AWS S3 (PHI Storage)** | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (or IAM role), `AWS_REGION`, `S3_BUCKET_NAME` | Dedicated private bucket (Block Public Access ON, SSE-S3/KMS, versioning), executed AWS BAA |
| **Stripe (Live Payments & Terminal)** | Live `STRIPE_SECRET_KEY`, Live `VITE_PAYMENTS_CLIENT_TOKEN`, Live `STRIPE_WEBHOOK_SECRET`, `STRIPE_TERMINAL_LOCATION`, paired physical reader IDs | Live verified Stripe account, Apple Pay domain verification on production domain, Terminal locations/readers registered |
| **GoHighLevel (SMS Reminders)** | GHL API key / OAuth credentials, `GHL_LOCATION_ID` (and/or Twilio credentials if keeping Twilio) | **HIPAA Compliance Add-On enabled on GHL + executed GHL BAA** before any PHI/appointment reminders are sent |
| **Email Provider (Google Workspace or Resend)** | `RESEND_API_KEY` + verified `EMAIL_FROM` (or Google Workspace SMTP/OAuth credentials if switching to Google), DNS SPF/DKIM/DMARC records | Executed BAA with Resend or Google Workspace; clinic-branded sender domain (replace `noreply@bookrka.com`) |
| **Google Calendar OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (matching production API callback URL) | Google Cloud project OAuth consent screen configured (Internal Workspace or verified production app) + Google Workspace BAA |
| **AI Scribe (OpenAI)** *(if used in prod)* | `OPENAI_API_KEY` (or `AI_PROVIDER_API_KEY`), `AI_MODEL` | Enterprise/API Zero-Data-Retention + executed OpenAI BAA before sending clinical audio/transcripts |
| **Legacy EMR Data Exports** | Encrypted data export files + credentials/access for legacy EMR export | Signed data transfer authorization & secure transfer channel |

---

## 4. What Needs Client Confirmation

1. **SMS & CRM Architecture:** Confirm whether SMS appointment reminders should be built natively against **GoHighLevel API** (replacing Twilio) or **Twilio**, and confirm GHL HIPAA tier + BAA status.
2. **Email Provider Choice:** Confirm whether transactional emails should stay on **Resend** (with BAA + clinic domain) or migrate to **Google Workspace / Gmail API**.
3. **Clinical Prescribing & Cosign RBAC:** Confirm whether prescriptions (`POST /clinical/prescriptions`) are **Medical Director-only** (Option A) or also permitted for **Nurse Practitioners** (`nurse_practitioner`).
4. **Google Calendar Sync Scope:** Confirm whether 1-way EMR -> Google Calendar push (neutral PHI-free events) is sufficient for January 2027 or if 2-way conflict blocking from Google Calendar is required at launch.
5. **Medical Record Export Format:** Confirm whether JSON + client-side PDF satisfies patient Right-of-Access at launch or if server-generated PDF/ZIP bundles archived to S3 are required.
6. **Data Migration Scope & Missing Emails:** Confirm which legacy systems are being migrated, how many years of historical appointments/notes/photos/consents must move, how to handle legacy patients lacking email addresses, and provide provider/service/location mapping tables.
7. **Production Domains & Branding:** Confirm exact production frontend domain (e.g. `bookrka.com` vs `app.radiantilykmedspa.com`) and backend API domain (`api.*`) so CORS, cookies, Google OAuth, and Apple Pay match.
8. **NPP Version & Policy Sign-Off:** Confirm the active Notice of Privacy Practices version/text (`"2026-07"` vs `"2027-01"`) and Privacy Officer approval of HIPAA policies.

---

## 5. What Development Work Remains

### Priority 0 — Critical Security & Stability Fixes
- Remove or lock down `tableCompatibility.routes.ts` (eliminate all unauthenticated PHI access, dynamic model fallback, fake `201` responses, mock `'valid-*'` consent tokens, and hard deletes).
- Remove auto-provisioning in `AuthService.login` (`auth.service.ts:74-198`).
- Move `/patient/amendment-requests` routes below `router.use(authenticate)` in `patient.routes.ts`.
- Remove hardcoded `UAT_DISABLE_MFA: true` / `MFA_ENFORCEMENT_ENABLED: false` in `env.ts`, remove hardcoded `"123456"` MFA bypass in `StaffLogin.tsx`, wire real TOTP enroll/challenge/recovery-code UI, and remove demo credential autofill buttons for production builds.
- Fix `marketing.routes.ts`, `staff.routes.ts`, and `/clinical/prescriptions` RBAC mismatches.
- Encrypt `StaffProfile.googleRefreshToken` with AES-256-GCM (`encryption.ts`); remove hardcoded fallback crypto secrets in `env.ts` / `mfaCrypto.ts`.
- Fix `AuthService.refreshTokens` `sessionId` bug, enforce active `Session` checks and server-side 15-minute idle timeout in `authenticate`, and fix `client.ts` `/staff` refresh skip + `AuthContext` `sessionStorage` override.
- Restrict CORS/CSRF `isAllowedOrigin` to exact production frontend origin(s) (remove wildcard `*.netlify.app`).

### Priority 1 — Core Functional & Integration Remediation
- **Stripe:** Implement PaymentIntent, SetupIntent/Card-on-File, Stripe Terminal, Refund API, and `POST /api/v1/billing/webhook` (`express.raw()` + signature verification + `WebhookLog`); rewire `StaffCheckout.tsx`, `AdminFinances.tsx`, `MyReceiptsCard.tsx`, and `CardOnFile.tsx` to real `/billing/*` endpoints and remove client-side fake-success logic.
- **Frontend-to-Backend Wiring:** Replace `localStorage` (`rka_demo_*`) fallbacks and `apiQuery` legacy calls in `ChartNoteEditor.tsx`, `GFEForm.tsx`, `StaffToday.tsx`, `StaffClients.tsx`, `StaffOrders.tsx`, `AdminAuditReport.tsx`, `PhotoCaptureFlow.tsx`, `SlotPicker.tsx`, and `GoogleCalendarConnect.tsx` with real `/api/v1/*` endpoints.
- **Clinical Autosave & Lot Consumption:** Add backend draft-tolerant SOAP autosave (`PATCH /clinical/soap-notes/:id/draft`), update `useChartDraftAutosave.ts` to persist to DB, and fix `ChartNoteEditor` to call `POST /inventory/usage` instead of `GET /consume_lot`.
- **S3 Uploads:** Replace `ApiClient.upload`/`createSignedUrl` stubs with real S3 presigned upload/download flows (`/patients/:id/documents/upload-url`, `/photos/upload-url`, `/documents/:id/download-url`).
- **Aesthetic Devices, GFE & Instructions:** Persist `DevicePreset`, `DeviceInventory` clinical fields, `DeviceMaintenance`, `GfeForm`, and pre/post-op instructions in Prisma behind authenticated REST routes.
- **GoHighLevel / Email / Google Calendar:** Implement GoHighLevel API client (if chosen), wire `createAppointment` / `createPublicBookingRequest` to `GoogleCalendarService`, implement 2-way sync if required, and replace legacy email/SMS endpoint names.
- **Frontend Build Fix:** Align `vite` and `@vitejs/plugin-react-swc` versions in `Loveble-Frotend/package.json` so `npm install` and `npm run build` succeed cleanly; remove unused `pg` from frontend dependencies.

### Priority 2 — Migration Pipeline & Background Workers
- Build idempotent server-side patient data migration CLI/pipeline (multi-key deduplication, dry-run validation, quarantined error CSV, S3 document/photo ingest, relational linking).
- Implement BullMQ workers (`src/jobs/*`) + Redis connection for appointment reminders, 30-day AI Scribe audio purge, lot expiry alerts, CMIA 15-business-day breach deadline alerts, and consent expiry.

### Priority 3 — Automated Testing & Observability
- Add backend unit/integration tests (auth, MFA, RBAC, double-booking, SOAP immutability/cosign, Stripe webhook signatures, inventory lot deduction, amendment requests).
- Expand frontend tests beyond `useIdleLogout.test.ts` (auth/MFA flows, checkout, charting).
- Fix `logger.ts` to redact camelCase PHI and avoid logging raw email addresses; fix `writeAuditLog` for system-initiated actions.

---

## 6. Must-Complete Pre-Launch Gates (Before January 2027 Go-Live)

1. Live production hosting, database (with confirmed engine alignment and automated encrypted backups), Redis, and S3 bucket operational and passing health checks.
2. All P0 security vulnerabilities closed, verified via negative security/RBAC regression tests, and **zero** demo/test data or demo login buttons left in production.
3. Executed BAAs on file for **every** vendor touching PHI (Cloud/DB, S3, Email, SMS/GHL, Google Workspace, AI Scribe if enabled, Stripe Healthcare if applicable).
4. Live Stripe end-to-end test transaction ($1.00 charge + webhook confirmation + refund) verified in production.
5. Patient data migration executed via dry-run + final cutover with 100% row/document reconciliation and clinic sign-off.
6. Staff MFA enrolled for 100% of privileged users, HIPAA training/policy acknowledgments completed, and Privacy Officer sign-off recorded.
