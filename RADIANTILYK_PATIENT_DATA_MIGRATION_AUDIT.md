# Radiantilyk EMR — Patient Data Migration Audit

**Audit Date:** December 3, 2026  
**Target Production Launch:** January 2027  
**Strict Rule Applied:** Read-only audit; zero patient data, database records, or code modified.

---

## 1. Current Patient Data State in the System

### 1.1 Database Connectivity & Live Record Verification
- During this audit, the configured database in `loveble backend/.env` (`acela.proxy.rlwy.net:29435/railway`) **closed the connection** (`Server has closed the connection`), and both Railway backend URLs returned **HTTP 404 Not Found**.
- Because the live MySQL instance could not be reached, **exact live row counts of existing patients, appointments, clinical notes, and documents could not be verified** and must be inspected directly by infrastructure/DB administrators before migration.

### 1.2 Known Seeded & Local Demo Data Artifacts
From code and seed inspection, the following test/demo data patterns exist in the codebase and scripts:
- **Seeded Users (`loveble backend/prisma/seed.ts`):** `admin@gmail.com`, `medicaldirector@gmail.com`, `securityofficer@gmail.com`, `staff@gmail.com`, and sample patient `user@gmail.com` ("Jane Doe").
- **Test/UAT Accounts (`loveble backend/src/services/auth.service.ts:932-954`, `scripts/verify-phase*.ts`):** `phase1-*@radiantilyk.com`, `nurseprectitioner@gmail.com`, `injector@gmail.com`, `scheduler@gmail.com`.
- **Frontend Hardcoded Demo References:** `PatientAuth.tsx` autofills `patient01@gmail.com`; `Loveble-Frotend/src/lib/testPatientFilter.ts` filters test patients in UI; `localStorage` keys (`rka_demo_clients`, `rka_demo_appointments`, `rka_demo_clinical_notes`, `rka_demo_gfe_records`, `rka_demo_prescription_orders`) store browser-only demo data.
- **Required Pre-Migration Step:** Export a read-only audit of `patient_profiles`, `users`, `appointments`, `soap_notes`, and `invoices` from the target production database and purge/archive all UAT/demo rows before loading real client PHI.

---

## 2. Existing Import & Migration Functionality

| Component | Current Status | Findings & Evidence |
|---|---|---|
| **Backend Patient Import API / CLI** | **NOT IMPLEMENTED** | Zero bulk patient import endpoints or CLI migration scripts exist in `loveble backend/src/` or `loveble backend/scripts/`. (`import-client-service-catalog.ts` only imports the clinic service catalog.) |
| **Frontend CSV Import UI (`StaffClients.tsx`)** | **BROKEN (Silent Data Loss)** | `StaffClients.tsx:272-410` parses a CSV in the browser and calls `apiQuery.from("imported_clients").upsert(payload)`. In `loveble backend/src/routes/tableCompatibility.routes.ts`, there is **no `imported_clients` GET or POST handler**—`POST /api/imported_clients` hits line 1736 and returns **`201 { success: true }` without saving anything to MySQL**, while `GET /api/imported_clients` returns `[]` (line 1183). |
| **Excel (`.xlsx` / `.xls`) Support** | **NOT IMPLEMENTED** | No Excel parsing library (`xlsx`, `exceljs`) exists in backend or frontend. |
| **Document / Photo Bulk Migration** | **NOT IMPLEMENTED** | No S3 batch ingest script exists. Moreover, frontend `ApiClient.upload` (`client.ts:306-308`) is a no-op stub. |
| **Legacy CRM Sync (`ghl-sync-contact`)** | **BROKEN (No-Op)** | `StaffClients.tsx:387` posts imported rows to `ghl-sync-contact`, which hits `tableCompatibility.routes.ts:1736` and returns fake `201` without contacting GoHighLevel. |

---

## 3. Data Coverage & Gap Analysis by Domain

The Prisma schema (`loveble backend/prisma/schema.prisma`) supports rich relational clinical data, **but no ingestion pipeline maps legacy exports into these tables**:

| Data Domain | Target Prisma Models | Current Import Support | Migration Gaps & Constraints |
|---|---|---|---|
| **Patient Profile & Contact** | `PatientProfile`, `Demographics`, `CommunicationPreference` | Broken CSV UI (only 7 fields: `first_name`, `last_name`, `email`, `phone`, `dob`, `gender`, `notes`) | 1. **`PatientProfile.email` is required (`String @unique`, non-nullable in `schema.prisma:425`)** — legacy patients without email addresses or patients sharing a family email will fail insertion!<br/>2. `notes` is parsed in `StaffClients.tsx` but `PatientProfile` has no `notes` column (only `medicalAlerts`).<br/>3. `Demographics` (address, emergency contact, Fitzpatrick type, insurance, preferred language, referral source) and `CommunicationPreference` (SMS/email/marketing opt-in) are not supported by any importer. |
| **Patient Portal Login** | `User`, `UserRole` | None | **CRITICAL SECURITY BLOCKER:** Migrating `PatientProfile` rows without `User` rows currently triggers `AuthService.login` (`auth.service.ts:138-196`) to allow **anyone knowing a patient's email to log in with any password and claim the account!** This auto-provisioning must be removed before migrating any real patients. |
| **Appointment History** | `Appointment`, `AppointmentService`, `AppointmentStatusHistory` | None | Requires mapping legacy provider names -> `StaffProfile.id`, clinic rooms/branches -> `Location.id`, legacy service names -> `Service.id`, legacy statuses -> `AppointmentStatus` enum, and timezone conversion (`America/Los_Angeles` -> UTC). |
| **Clinical Records** | `Encounter`, `SoapNote`, `SoapNoteVersion`, `NoteSignature`, `MedicalHistory`, `Allergy`, `Medication`, `GfeForm`, `TreatmentUsage`, `ProtocolRun` | None | Historical signed notes must be imported as `signed`/`locked` with immutable `NoteSignature` attribution (author + cosigner) and linked `Encounter` + `PatientProfile`. Historical allergies/medications/medical histories need structured parsing. |
| **Consents & NPP** | `ConsentTemplate`, `ConsentAssignment`, `ConsentSignature`, `PatientIntake`, `PatientProfile.nppAcknowledgedAt` | None | Signed historical consent PDFs must be archived in S3 (`PatientDocument`) and/or linked to `ConsentSignature` with original signature timestamps and IP/audit metadata. |
| **Documents & Clinical Photos** | `PatientDocument`, `PatientPhoto` | None | Requires secure server-side S3 upload (`SSE-S3`), MIME/extension validation, checksum verification, and mapping `fileKey` (`patients/<patientId>/documents/...` and `patients/<patientId>/photos/...`) into Prisma. |
| **Billing, Packages & Credits** | `Invoice`, `InvoiceItem`, `Payment`, `PatientCredit`, `Package`, `Reward` | None | Outstanding balances, prepaid package units/credits, and loyalty points must be reconciled in integer cents (`amountCents`) and audited. |

---

## 4. Duplicate Detection, Validation & Data Integrity Risks

1. **Duplicate Patient Detection:**
   - Currently, `StaffClients.tsx:359-364` only deduplicates by exact lowercase `email` **within the uploaded CSV file**, and `PatientService.createPatient` only checks `PatientProfile.email`.
   - Real clinic exports frequently contain duplicate profiles (e.g., maiden vs. married name, missing email, different email on repeat visit, formatted vs. unformatted phone `(408) 555-1234` vs `4085551234`).
   - **Required:** Multi-stage matching engine using normalized `email`, E.164 `phone`, and `(normalized firstName + lastName + dateOfBirth)` with a **manual conflict review queue** (never auto-merge without clinic sign-off).
2. **Data Validation & Error Handling:**
   - `StaffClients.tsx:320,328` silently drops rows missing `email`, `first_name`, or `last_name` without generating a downloadable error/rejected-row CSV report.
   - `new Date(cols[iDob])` (`StaffClients.tsx:334`) is timezone-dependent and can shift dates of birth by 1 day! Dates must be parsed strictly as `YYYY-MM-DD` without UTC offset shifts.
   - Phone numbers need E.164 normalization (`+1...` for US numbers) so Twilio/GHL SMS reminders work reliably.
3. **Referential Integrity & Idempotency:**
   - All migration scripts must store a `legacyExternalId` / `sourceSystem` mapping table (or deterministic idempotency keys) so re-running a failed batch does not duplicate appointments, notes, or credits.
   - Imports must run inside batched transactions with dry-run validation (`--dry-run`) and row-level reconciliation counts (source rows = imported + merged + quarantined).

---

## 5. Information & Export Format Needed from the Client

Before building and running the migration pipeline, the client must provide:

1. **Source System Identification:** Name of the current/legacy EMR, booking, CRM, and POS systems (e.g., Boulevard, Zenoti, JaneApp, Vagaro, Aesthetic Record, Mangomint, GoHighLevel, Square/Stripe).
2. **Sample & Full Data Exports (via encrypted transfer, never plain email):**
   - **Patients / Demographics:** CSV or JSON (`external_patient_id`, `first_name`, `last_name`, `email`, `phone`, `dob` as `YYYY-MM-DD`, `gender`, `address`, `city`, `state`, `zip`, `emergency_contact`, `allergies`, `medications`, `medical_history`, `medical_alerts`, `sms_opt_in`, `email_opt_in`, `marketing_opt_in`, `created_at`).
   - **Appointment History:** CSV or JSON (`external_appt_id`, `external_patient_id`, `provider_name/email`, `location_name`, `service_name`, `start_at` with timezone, `end_at`, `status`, `notes`).
   - **Clinical Notes & Injectables:** Structured JSON/CSV or exported PDFs (`external_note_id`, `external_patient_id`, `external_appt_id`, `encounter_date`, `provider`, `cosigner`, `subjective`, `objective`, `assessment`, `plan`, `product`, `lot_number`, `units_used`, `injection_sites`, `signed_at`, `status`).
   - **Consents, Intake & Documents / Photos:** Zip/S3 archive of PDFs/JPEGs + a `manifest.csv` mapping `file_path` -> `external_patient_id`, `document_type` (`consent`, `intake`, `id_card`, `before_photo`, `after_photo`), `encounter_date`, `consent_form_name`, `signed_at`.
   - **Financials / Active Balances (if migrating):** Open invoices, active prepaid packages/unit banks, gift cards/credits, and loyalty points.
3. **Reference Mapping Tables & Policy Decisions:**
   - Exact decision on handling **patients without an email address** (synthetic placeholder vs. making `email` nullable in schema).
   - Mapping of legacy provider names -> Radiantilyk staff emails, legacy services -> Radiantilyk `services` catalog, and legacy locations -> Radiantilyk `locations`.
   - Cutover window plan (freeze legacy EMR writes during final delta export).
