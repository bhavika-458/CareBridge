# CareBridge Agent Playbook

## How to use
1. Keep this file in the project root: `D:\Spring-boot\carebridge-main`.
2. Before each phase run `git add .` then `git commit -m "before phase N"`.
3. Tell the agent: **"Read CAREBRIDGE_AGENT_PLAYBOOK.md. Do Phase N only. Stop when finished and list every file you created or changed."**
4. Afterwards: restart the changed services, test the "Done when" line, read the changed files, then commit and push.
5. Tell Claude "Phase N done" and ask for an updated Status section.

Minimum good demo: Phases 1, 2, 3 and 5. Add 4, 6 and 7 as time allows. Do 8 and 9 last.

## Project
CareBridge helps family members and non-medical staff look after elderly patients (dementia, Alzheimer's). It records and flags; it never diagnoses. Design rule: "Normal should be simple. Problems should reveal detail."

Architecture (root `D:\Spring-boot\carebridge-main`; Maven, Spring Boot 4.1, MySQL 8):
- `eureka-server` 8761: service registry
- `config-server` 8888: reads the GitHub repo `carebridge-config`, a separate repo OUTSIDE this folder. Never edit it.
- `api-gateway` 8080: the only entry point. Validates the JWT. `/auth/**` goes to AUTH-SERVICE, `/patients/**` goes to PATIENT-SERVICE. CORS is open for the local demo.
- `auth-service` 8082: package `com.carebridge.auth_service`, database `carebridge_auth`
- `patient-service` 8083: package `patient_service` (rename planned in Phase 9), database `carebridge_patient`, layers controller / service / repository / entity
- `frontend/`: plain HTML, CSS, vanilla JS (`index.html`, `css/styles.css`, `js/main.js`)
- `start-carebridge.bat` starts everything. `discovery-server` is unused.

Current behaviour:
- `POST /auth/register {name,email,password}` and `POST /auth/login` which returns `{"token": "..."}`. JWT lasts 1 hour, subject = email, claim `role`. Passwords are BCrypt hashed.
- The same JWT secret is hard-coded in the gateway filter, the auth-service filter and `JwtService`. Keep them identical until Phase 9.
- Patient fields: id, patientId (e.g. SC1024), name, room, condition (column `medical_condition`), mood, facilityRegistered, doctorName, hasActiveConcern.
- Endpoints: `GET /patients`, `GET /patients/{patientId}`, `POST /patients`. An unknown patientId currently returns an empty 200 (fixed in Phase 3).
- Everything except `/auth/**` needs `Authorization: Bearer <token>`.
- Google login code exists but is switched off on purpose. Leave it alone.

Roles: CAREGIVER (looks after assigned patients) and GUARDIAN (family or facility staff; creates patients and assigns caregivers). The doctor is only a `doctorName` text field.

## Rules for the agent
- Keep it simple and basic. No extra features, no new frameworks. One phase at a time.
- Do not change ports, gateway routes, `application.properties`, the JWT secret or existing security code unless the phase says so. If a change in `carebridge-config` is ever needed, give me the exact lines instead of editing.
- Put ALL new endpoints under `/patients/**` so no gateway route change is needed.
- Use the existing packages and folder structure. Short, plain comments, because I must explain the code in a viva.
- Never print or commit passwords or API keys. Use environment variables.
- Frontend colours: teal #087F7B, coral #E76F51, mint #B8DDD5, amber #E9A23B, cream #FAF8F3, navy #183B42. Calm layout, large readable text for tablets, no fake data.
- Finish every phase with: files changed, how to test (browser or PowerShell lines), and a one-line git commit message.

## Status
DONE: gateway, discovery and config working; email/password login; patient-service with 3 test patients (list, lookup, add); gateway routing and CORS tested; pushed to GitHub.
NEXT: Phase 1.

---

## Phase 1: Frontend login and patient list
Frontend only. Define `const API_BASE = "http://localhost:8080";` once at the top of `main.js`.
- Login form calls `POST /auth/login` and keeps the token in `sessionStorage`.
- After login, show the patients from `GET /patients` as clickable cards (name and room).
- Clicking a patient, or typing a Patient ID into a lookup box (`GET /patients/{patientId}`), shows a Today's Care card: name, patientId, room, condition, mood, and doctorName only if facilityRegistered is true.
- hasActiveConcern false: calm "Everything looks normal today" view. True: coral "Concern reported" banner.
- A 401 goes back to login with "Session expired, please log in again". An empty response shows "Patient not found". A network failure shows "Cannot reach the server. Is it running?".
- Add a Log out button. Do not show medicines, meals or appointments yet.

Done when: logging in with `test@example.com` / `Test@1234` shows the patients and a working card.

## Phase 2: Demo data
Create `scripts/load-demo-patients.ps1`. It logs in through the gateway, reads `GET /patients`, and POSTs about 6 demo patients that do not exist yet.
- Mix normal patients and patients with hasActiveConcern = true.
- Mix facilityRegistered true (with a doctorName) and false (no doctor).
- Use different conditions (dementia, Alzheimer's, depression, general elderly care) and made-up names, with patientIds like SC1026, SC1027.
- Email and password are script parameters, defaulting to `test@example.com` / `Test@1234`.

Done when: running the script twice leaves 9 patients with no duplicates.

## Phase 3: Roles and protection
auth-service:
- `POST /auth/register` accepts an optional `role` of CAREGIVER or GUARDIAN (default CAREGIVER). Reject any other value. Existing accounts with role USER are treated as CAREGIVER.

patient-service (this phase may change `pom.xml` and add security here only):
- Add JWT validation by copying the pattern of auth-service's `JwtAuthenticationFilter` and `SecurityConfig`, with the same secret. No valid token means 401, even when calling port 8083 directly.
- `GET /patients` and `GET /patients/{patientId}`: any logged-in role.
- `POST /patients`: GUARDIAN only; others get 403.
- `GET /patients/{patientId}` returns 404 when not found. patientId must be unique; a duplicate returns 409.

Frontend: register form with a role choice; the "Add patient" form is visible only to a GUARDIAN (read the role from the token payload); show clear messages for 403 and 404.

Note for testing: to make the test account a guardian, run in MySQL Workbench `UPDATE carebridge_auth.users SET role='GUARDIAN' WHERE email='test@example.com';` then log in again.

Done when: a CAREGIVER gets 403 on adding a patient, a GUARDIAN can add one, and `http://localhost:8083/patients` without a token returns 401.

## Phase 4: Assign caregivers
- Add `assignedCaregiverEmail` to Patient. A GUARDIAN sets it when creating a patient and can change it with `PUT /patients/{patientId}/caregiver {"email": "..."}`.
- A CAREGIVER sees only patients assigned to their own email (list and lookup; others return 404). A GUARDIAN sees all patients.
- Frontend: the guardian's add-patient form gets a caregiver email field.
- Update the demo script to assign the demo patients to `caregiver@example.com`.

Done when: logging in as `caregiver@example.com` shows only the assigned patients.

## Phase 5: Concern reporting
patient-service: a `Concern` entity with id, patientId, type, note, reportedBy (email from the token), createdAt, status (OPEN or REVIEWED).
- Types: MOOD_CHANGE, CONFUSION, MISSED_MEDICINE, TROUBLE_SLEEPING, NOT_EATING_DRINKING, FALL_INJURY, OTHER.
- `POST /patients/{patientId}/concerns` (CAREGIVER or GUARDIAN) saves a concern and sets the patient's hasActiveConcern to true.
- `GET /patients/{patientId}/concerns` lists the concerns.
- `PUT /patients/{patientId}/concerns/{id}/review` (GUARDIAN only) sets REVIEWED, and sets hasActiveConcern to false when no OPEN concerns remain.

Frontend: a "Something doesn't look right?" section with one button per type and a note box. When hasActiveConcern is true, show the concern list, with a "Mark as reviewed" button for guardians.

Done when: reporting a concern turns the card to the coral view, and reviewing it turns it back to normal.

## Phase 6: Medicines
- A `Medicine` entity with id, patientId, name, dosage, timeOfDay (MORNING, AFTERNOON or EVENING) and lastTakenDate.
- `GET /patients/{patientId}/medicines` returns each medicine with `takenToday` (true when lastTakenDate is today).
- `POST /patients/{patientId}/medicines` (GUARDIAN) adds one.
- `POST /patients/{patientId}/medicines/{id}/taken` (CAREGIVER or GUARDIAN) sets lastTakenDate to today.

Frontend: a Medicines block on the card showing done or due per time of day and a count like "2/3", with a "Mark taken" button.

## Phase 7: Appointments
- An `Appointment` entity with id, patientId, doctorName, dateTime and notes.
- `GET /patients/{patientId}/appointments` returns upcoming ones in date order. `POST` (GUARDIAN) adds one.
- Frontend: show the next appointment on the card.

## Phase 8: AI concern summary (optional)
When a concern is saved, call an AI API for a short summary and an urgency tag (LOW, MEDIUM or HIGH), and store both on the concern.
- The prompt must say: never diagnose; only summarise and flag for review by a person.
- Read the API key from the environment variable `AI_API_KEY` and the URL and model from properties. If the key is missing or the call fails, save the concern anyway with no summary.
- Show the summary and tag next to the concern. Label it "AI-assisted, not a diagnosis".

## Phase 9: Cleanup
- Move `patient-service` to the package `com.carebridge.patient_service` (including the test class); make sure it compiles and runs.
- Read the JWT secret from the environment variable `JWT_SECRET` (with the current value as the default) in all three places, so they always match.
- Write a `README.md`: what the project is, the architecture, how to start it, the demo login, and how to test.
- Run a final check: start everything with `start-carebridge.bat`, log in, and walk through each feature.
