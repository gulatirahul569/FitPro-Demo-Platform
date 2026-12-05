# Architectural Decisions

This file records resolved implementation decisions made during the onboarding, trainer verification, trainer panel upgrade, and configurable payouts build.

## 1. Feature Flags and Backward Compatibility
- `FEATURES.customerOnboarding` and `FEATURES.trainerVerification` default to `false` in `src/lib/features.js`.
- `FEATURES.directBooking` and `FEATURES.gyms` remain `false`.
- `FEATURES.becomeTrainer` stays `false` until the new public recruitment and email-verification flow is complete in Phase 3.
- Pure rules (`getTrainerEligibility`, onboarding gate, stage transitions) are strict and side-effect free; callers check `FEATURES.trainerVerification` / `FEATURES.customerOnboarding` so existing leads, trainers, applications, and baseline integration tests (`flow`, `flow2`, `flow4`) continue working seamlessly when flags are off, and enforce full verification/onboarding when enabled.

## 2. UIDAI Aadhaar Offline e-KYC Certificate & Fallback
- Bundled certificate: `src/lib/certs/uidai_offline_publickey_2026.cer` (Subject: `CN=DS Unique Identification Authority of India 06, O=UNIQUE IDENTIFICATION AUTHORITY OF INDIA`, valid `2026-02-03` to `2029-02-03`).
- Source: UIDAI ecosystem media repository (`https://backend.uidai.gov.in/get/files/media/document/2026-07/uidai_offline_publickey_2026.cer`).
- ZIP decryption uses `@zip.js/zip.js` (pure JS, supports standard ZipCrypto and AES zip passwords without native binaries).
- XML digital signature verification uses `@xmldom/xmldom` + `xml-crypto` (`SignedXml`) with `getCertFromKeyInfo: () => null` so verification ALWAYS uses our bundled UIDAI public certificate and never trusts an attacker-supplied `<X509Certificate>` inside the XML.
- Fallback flag: `FEATURES.aadhaarSignatureCheck` defaults to `true`. If set to `false` by operations (for example during a UIDAI certificate rotation window before the bundled `.cer` is updated), the ZIP/XML is still parsed, stored privately, and explicitly marked `verification: "manual"` so an admin must verify it by eye. Verification is never silently skipped.

## 3. Private Storage Isolation
- Sensitive documents (resumes, certificates, Aadhaar ZIPs, extracted Aadhaar photos, selfies, police verification certificates) use `src/lib/privateStorage.js` backed by a separate private Vercel Blob store (`BLOB_PRIVATE_READ_WRITE_TOKEN`) with `access: "private"`.
- Random file paths (`private/<folder>/<16-byte-hex>.<ext>`) are generated server-side; client filenames are never trusted or stored in blob paths.
- Files are never served directly via blob URLs. All downloads stream through `GET /api/files/[id]` after server-side authentication, role, and ownership verification, with admin views logged in `auditLogs`.

## 4. Baseline Integration Test Alignment (`notifyRefundProcessed`)
- In the baseline repository, `docs/NOTIFICATIONS.md` and `tests/integration/flow3.test.mjs` expected an admin bell alert for `"Refund sent"`, whereas `src/lib/notifications.js` only created a sales bell alert. Both `admin` and `sales` bell alerts are now emitted on `notifyRefundProcessed` so both teams stay informed and existing tests pass.

## 5. Trainer Schedule Integration
- Rather than hiding `/trainer/schedule`, trainer weekly hours saved in `trainerProfiles.schedule` are kept active and checked via a pure IST helper (`checkTrainerScheduleWarning`) during sales booking creation to show a non-blocking warning when a session falls outside the trainer's saved hours.
