/* CareBridge — Phase 5: concern reporting, concern list, review */

const API_BASE = 'http://localhost:8080';
const TOKEN_KEY = 'carebridgeToken';

// ── DOM references ────────────────────────────────────────────────────────────

const loginView      = document.getElementById('login-view');
const patientsView   = document.getElementById('patients-view');
const logoutButton   = document.getElementById('logout-button');

// Login panel
const loginPanelInner    = document.getElementById('login-panel-inner');
const loginForm          = document.getElementById('login-form');
const loginMessage       = document.getElementById('login-message');
const showRegisterButton = document.getElementById('show-register-button');

// Register panel
const registerPanelInner = document.getElementById('register-panel-inner');
const registerForm       = document.getElementById('register-form');
const registerMessage    = document.getElementById('register-message');
const showLoginButton    = document.getElementById('show-login-button');

// Patients view
const patientsMessage = document.getElementById('patients-message');
const patientList     = document.getElementById('patient-list');
const todayCarePanel  = document.getElementById('today-care-panel');
const lookupForm      = document.getElementById('lookup-form');
const lookupInput     = document.getElementById('lookup-input');
const lookupMessage   = document.getElementById('lookup-message');

// Add-patient section (Guardian only)
const addPatientSection      = document.getElementById('add-patient-section');
const toggleAddPatientButton = document.getElementById('toggle-add-patient-button');
const addPatientFormWrapper  = document.getElementById('add-patient-form-wrapper');
const addPatientForm         = document.getElementById('add-patient-form');
const addPatientMessage      = document.getElementById('add-patient-message');
const cancelAddPatientButton = document.getElementById('cancel-add-patient-button');
const facilityCheckbox       = document.getElementById('ap-facilityRegistered');
const doctorGroup            = document.getElementById('ap-doctor-group');

// ── Boot ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Login / register panel toggles
  loginForm.addEventListener('submit', handleLogin);
  showRegisterButton.addEventListener('click', showRegisterPanel);
  registerForm.addEventListener('submit', handleRegister);
  showLoginButton.addEventListener('click', showLoginPanel);

  // Patients view
  logoutButton.addEventListener('click', handleLogout);
  lookupForm.addEventListener('submit', handleLookup);

  // Add-patient form (Guardian only)
  toggleAddPatientButton.addEventListener('click', () => {
    addPatientFormWrapper.hidden = !addPatientFormWrapper.hidden;
  });
  cancelAddPatientButton.addEventListener('click', () => {
    addPatientFormWrapper.hidden = true;
    addPatientForm.reset();
    setMessage(addPatientMessage, '');
  });
  addPatientForm.addEventListener('submit', handleAddPatient);

  // Show/hide doctor name field based on facility-registered checkbox
  facilityCheckbox.addEventListener('change', () => {
    doctorGroup.hidden = !facilityCheckbox.checked;
  });
  doctorGroup.hidden = true; // hidden by default until checkbox is ticked

  // Resume existing session
  if (sessionStorage.getItem(TOKEN_KEY)) {
    showPatientsView();
    loadPatients();
  }
});

// ── Auth panel toggles ────────────────────────────────────────────────────────

function showRegisterPanel() {
  loginPanelInner.hidden    = true;
  registerPanelInner.hidden = false;
  setMessage(loginMessage, '');
  setMessage(registerMessage, '');
}

function showLoginPanel() {
  registerPanelInner.hidden = true;
  loginPanelInner.hidden    = false;
  setMessage(loginMessage, '');
  setMessage(registerMessage, '');
}

// ── Login ─────────────────────────────────────────────────────────────────────

async function handleLogin(event) {
  event.preventDefault();
  setMessage(loginMessage, '');

  const loginButton = document.getElementById('login-button');
  loginButton.disabled = true;

  try {
    const data = new FormData(loginForm);
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email:    data.get('email'),
        password: data.get('password')
      })
    });

    if (!response.ok) {
      setMessage(
        loginMessage,
        response.status === 401
          ? 'Email or password is incorrect.'
          : 'Login failed. Please try again.'
      );
      return;
    }

    const result = await response.json();
    if (!result.token) {
      setMessage(loginMessage, 'The server did not return a token.');
      return;
    }

    sessionStorage.setItem(TOKEN_KEY, result.token);
    loginForm.reset();
    showPatientsView();
    await loadPatients();

  } catch {
    setMessage(loginMessage, 'Cannot reach the server. Is it running?');
  } finally {
    loginButton.disabled = false;
  }
}

// ── Register ──────────────────────────────────────────────────────────────────

async function handleRegister(event) {
  event.preventDefault();
  setMessage(registerMessage, '');

  const registerButton = document.getElementById('register-button');
  registerButton.disabled = true;

  try {
    const data = new FormData(registerForm);
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name:     data.get('name'),
        email:    data.get('email'),
        password: data.get('password'),
        role:     data.get('role')
      })
    });

    const text = await response.text();

    if (response.status === 409) {
      setMessage(registerMessage, 'That email is already registered.');
      return;
    }
    if (response.status === 400) {
      setMessage(registerMessage, text || 'Please fill in all fields correctly.');
      return;
    }
    if (!response.ok) {
      setMessage(registerMessage, 'Registration failed. Please try again.');
      return;
    }

    // Success — switch to login panel with a confirmation message
    registerForm.reset();
    showLoginPanel();
    setMessage(loginMessage, 'Account created. You can now log in.');

  } catch {
    setMessage(registerMessage, 'Cannot reach the server. Is it running?');
  } finally {
    registerButton.disabled = false;
  }
}

// ── Load patient list ─────────────────────────────────────────────────────────

async function loadPatients() {
  setMessage(patientsMessage, '');
  patientList.replaceChildren();
  showEmptyCare('Select a patient to see their care summary.');

  try {
    const response = await fetch(`${API_BASE}/patients`, {
      headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` }
    });

    if (response.status === 401) {
      expireSession();
      return;
    }

    if (!response.ok) {
      setMessage(patientsMessage, 'Could not load patients. Please try again.');
      return;
    }

    const text     = await response.text();
    const patients = text.trim() ? JSON.parse(text) : [];

    if (!Array.isArray(patients) || patients.length === 0) {
      setMessage(patientsMessage, 'No patients found.');
      return;
    }

    renderPatientList(patients);

  } catch {
    setMessage(patientsMessage, 'Cannot reach the server. Is it running?');
  }
}

// ── Patient ID lookup ─────────────────────────────────────────────────────────

async function handleLookup(event) {
  event.preventDefault();
  const id = lookupInput.value.trim();
  if (!id) return;
  setMessage(lookupMessage, '');

  const lookupButton = document.getElementById('lookup-button');
  lookupButton.disabled = true;

  try {
    const response = await fetch(`${API_BASE}/patients/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` }
    });

    if (response.status === 401) {
      expireSession();
      return;
    }

    if (response.status === 404) {
      setMessage(lookupMessage, 'Patient not found.');
      showEmptyCare('Patient not found.');
      return;
    }

    if (!response.ok) {
      setMessage(lookupMessage, 'Could not look up that patient.');
      return;
    }

    const text = await response.text();
    if (!text.trim()) {
      // Legacy: backend returned 200 with empty body before Phase 3 fix
      setMessage(lookupMessage, 'Patient not found.');
      showEmptyCare('Patient not found.');
      return;
    }

    const patient = JSON.parse(text);
    if (!patient || !patient.name) {
      setMessage(lookupMessage, 'Patient not found.');
      showEmptyCare('Patient not found.');
      return;
    }

    lookupInput.value = '';
    renderTodayCare(patient);

  } catch {
    setMessage(lookupMessage, 'Cannot reach the server. Is it running?');
  } finally {
    lookupButton.disabled = false;
  }
}

// ── Add patient (Guardian only) ───────────────────────────────────────────────

async function handleAddPatient(event) {
  event.preventDefault();
  setMessage(addPatientMessage, '');

  const addButton = document.getElementById('add-patient-button');
  addButton.disabled = true;

  try {
    const data = new FormData(addPatientForm);
    const body = {
      patientId:               data.get('patientId'),
      name:                    data.get('name'),
      room:                    data.get('room'),
      condition:               data.get('condition'),
      mood:                    data.get('mood'),
      facilityRegistered:      facilityCheckbox.checked,
      doctorName:              facilityCheckbox.checked ? data.get('doctorName') : '',
      assignedCaregiverEmail:  data.get('assignedCaregiverEmail') || '',
      hasActiveConcern:        false
    };

    const response = await fetch(`${API_BASE}/patients`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`
      },
      body: JSON.stringify(body)
    });

    if (response.status === 401) {
      expireSession();
      return;
    }
    if (response.status === 403) {
      setMessage(addPatientMessage, 'Only a Guardian can add patients.');
      return;
    }
    if (response.status === 409) {
      setMessage(addPatientMessage, 'A patient with that ID already exists.');
      return;
    }
    if (!response.ok) {
      setMessage(addPatientMessage, 'Could not save patient. Please try again.');
      return;
    }

    // Success: close the form, reload the list
    addPatientForm.reset();
    doctorGroup.hidden          = true;
    addPatientFormWrapper.hidden = true;
    setMessage(addPatientMessage, '');
    await loadPatients();

  } catch {
    setMessage(addPatientMessage, 'Cannot reach the server. Is it running?');
  } finally {
    addButton.disabled = false;
  }
}

// ── Render patient list ───────────────────────────────────────────────────────

function renderPatientList(patients) {
  patients.forEach((patient) => {
    const li     = document.createElement('li');
    const button = document.createElement('button');
    const name   = document.createElement('span');
    const room   = document.createElement('span');

    button.className = 'patient-list-button';
    button.type      = 'button';

    name.className   = 'patient-list-name';
    name.textContent = patient.name || 'Unnamed patient';

    room.className   = 'patient-list-room';
    room.textContent = patient.room ? `Room ${patient.room}` : 'Room not set';

    if (patient.hasActiveConcern) {
      const dot = document.createElement('span');
      dot.className = 'concern-dot';
      dot.title     = 'Active concern';
      dot.setAttribute('aria-label', 'Active concern');
      button.append(dot);
    }

    button.append(name, room);
    button.addEventListener('click', () => renderTodayCare(patient));
    li.append(button);
    patientList.append(li);
  });
}

// ── Render Today's Care card ──────────────────────────────────────────────────

function renderTodayCare(patient) {
  todayCarePanel.replaceChildren();

  const heading = document.createElement('div');
  heading.className = 'care-card-heading';
  const title = document.createElement('h2');
  title.id          = 'today-care-title';
  title.textContent = "Today's Care";
  heading.append(title);
  todayCarePanel.append(heading);

  if (patient.hasActiveConcern) {
    const banner = document.createElement('p');
    banner.className   = 'concern-banner';
    banner.textContent = 'Concern reported';
    todayCarePanel.append(banner);
  } else {
    const ok = document.createElement('p');
    ok.className   = 'normal-summary';
    ok.textContent = 'Everything looks normal today';
    todayCarePanel.append(ok);
  }

  const dl = document.createElement('dl');
  dl.className = 'patient-details';
  addDetail(dl, 'Name',       patient.name);
  addDetail(dl, 'Patient ID', patient.patientId);
  addDetail(dl, 'Room',       patient.room);
  addDetail(dl, 'Condition',  patient.condition);
  addDetail(dl, 'Mood',       patient.mood);
  if (patient.facilityRegistered) {
    addDetail(dl, 'Doctor', patient.doctorName);
  }
  // Show assigned caregiver only to GUARDIANs
  if (getRoleFromToken() === 'GUARDIAN' && patient.assignedCaregiverEmail) {
    addDetail(dl, 'Caregiver', patient.assignedCaregiverEmail);
  }
  todayCarePanel.append(dl);

  // Load and render the concern section below the detail list
  loadAndRenderConcerns(patient);
  // Load and render the medicines block below the concern section
  loadAndRenderMedicines(patient);
  // Load and render the next appointment below the medicines block
  loadAndRenderAppointments(patient);
}

function addDetail(list, label, value) {
  const row = document.createElement('div');
  row.className = 'patient-detail';
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = label;
  dd.textContent = value || 'Not provided';
  row.append(dt, dd);
  list.append(row);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Decode the role from the JWT payload without a library.
 *
 * A JWT payload is base64url-encoded (uses - and _ instead of + and /).
 * atob() needs standard base64, so we:
 *   1. Replace the base64url alphabet back to standard base64.
 *   2. Pad with '=' to the next multiple of 4 (atob rejects unpadded input).
 *
 * Returns 'CAREGIVER' as a safe default if anything goes wrong.
 */
function getRoleFromToken() {
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return 'CAREGIVER';

    // Middle segment is the payload
    let b64 = token.split('.')[1];

    // Step 1: convert base64url alphabet to standard base64
    b64 = b64.replace(/-/g, '+').replace(/_/g, '/');

    // Step 2: add '=' padding so length is a multiple of 4
    const pad = b64.length % 4;
    if (pad === 2) b64 += '==';
    else if (pad === 3) b64 += '=';

    const payload = JSON.parse(atob(b64));
    const role    = payload.role || '';

    // Treat legacy USER role as CAREGIVER
    return (role === 'GUARDIAN') ? 'GUARDIAN' : 'CAREGIVER';
  } catch {
    return 'CAREGIVER';
  }
}

function showPatientsView() {
  loginView.hidden    = true;
  patientsView.hidden = false;
  logoutButton.hidden = false;

  // Show the add-patient section only to GUARDIANs
  const role = getRoleFromToken();
  addPatientSection.hidden = (role !== 'GUARDIAN');
}

function showLoginView(message) {
  patientsView.hidden = true;
  loginView.hidden    = false;
  logoutButton.hidden = true;

  // Reset both sub-panels back to login
  loginPanelInner.hidden    = false;
  registerPanelInner.hidden = true;

  patientList.replaceChildren();
  showEmptyCare('Select a patient to see their care summary.');
  setMessage(patientsMessage, '');
  setMessage(lookupMessage, '');
  setMessage(loginMessage, message);
}

function expireSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  showLoginView('Session expired, please log in again.');
}

function handleLogout() {
  sessionStorage.removeItem(TOKEN_KEY);
  loginForm.reset();
  showLoginView('');
}

function showEmptyCare(message) {
  todayCarePanel.replaceChildren();
  const empty = document.createElement('div');
  empty.className = 'empty-care';
  const h2 = document.createElement('h2');
  h2.id          = 'today-care-title';
  h2.textContent = "Today's Care";
  const p = document.createElement('p');
  p.textContent = message;
  empty.append(h2, p);
  todayCarePanel.append(empty);
}

function setMessage(element, text) {
  element.textContent = text;
}

// ── Concern section ───────────────────────────────────────────────────────────

const CONCERN_TYPES = [
  { value: 'MOOD_CHANGE',          label: 'Mood change' },
  { value: 'CONFUSION',            label: 'Confusion' },
  { value: 'MISSED_MEDICINE',      label: 'Missed medicine' },
  { value: 'TROUBLE_SLEEPING',     label: 'Trouble sleeping' },
  { value: 'NOT_EATING_DRINKING',  label: 'Not eating / drinking' },
  { value: 'FALL_INJURY',          label: 'Fall or injury' },
  { value: 'OTHER',                label: 'Other' }
];

/**
 * Fetches concerns for a patient, then renders both the "report" form and
 * the concern list inside todayCarePanel.
 */
async function loadAndRenderConcerns(patient) {
  // ── Report-a-concern section ──────────────────────────────────────────────
  const section = document.createElement('div');
  section.className = 'concern-section';

  const sectionTitle = document.createElement('h3');
  sectionTitle.className   = 'concern-section-title';
  sectionTitle.textContent = 'Something doesn\'t look right?';
  section.append(sectionTitle);

  // Type buttons
  const typeRow = document.createElement('div');
  typeRow.className = 'concern-type-row';

  let selectedType = null;

  CONCERN_TYPES.forEach(({ value, label }) => {
    const btn = document.createElement('button');
    btn.type      = 'button';
    btn.className = 'concern-type-btn';
    btn.dataset.value = value;
    btn.textContent   = label;
    btn.addEventListener('click', () => {
      // Toggle selection
      typeRow.querySelectorAll('.concern-type-btn').forEach(b => b.classList.remove('selected'));
      if (selectedType === value) {
        selectedType = null;
      } else {
        btn.classList.add('selected');
        selectedType = value;
      }
    });
    typeRow.append(btn);
  });
  section.append(typeRow);

  // Note textarea
  const noteArea = document.createElement('textarea');
  noteArea.className   = 'concern-note-input';
  noteArea.placeholder = 'Add a note (optional)';
  noteArea.rows        = 3;
  section.append(noteArea);

  // Submit message + button
  const reportMsg = document.createElement('p');
  reportMsg.className = 'app-message';
  reportMsg.setAttribute('role', 'alert');
  section.append(reportMsg);

  const reportBtn = document.createElement('button');
  reportBtn.type      = 'button';
  reportBtn.className = 'btn btn-coral';
  reportBtn.textContent = 'Report concern';
  reportBtn.addEventListener('click', async () => {
    setMessage(reportMsg, '');
    if (!selectedType) {
      setMessage(reportMsg, 'Please choose a concern type.');
      return;
    }
    reportBtn.disabled = true;
    try {
      const response = await fetch(
        `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/concerns`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`
          },
          body: JSON.stringify({ type: selectedType, note: noteArea.value.trim() })
        }
      );
      if (response.status === 401) { expireSession(); return; }
      if (!response.ok) {
        setMessage(reportMsg, 'Could not save concern. Please try again.');
        return;
      }
      // Refresh the whole card so the banner flips to coral and list updates
      patient.hasActiveConcern = true;
      renderTodayCare(patient);
    } catch {
      setMessage(reportMsg, 'Cannot reach the server. Is it running?');
    } finally {
      reportBtn.disabled = false;
    }
  });
  section.append(reportBtn);

  todayCarePanel.append(section);

  // ── Concern list ──────────────────────────────────────────────────────────
  try {
    const response = await fetch(
      `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/concerns`,
      { headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` } }
    );

    if (response.status === 401) { expireSession(); return; }
    if (!response.ok) return;

    const concerns = await response.json();
    if (!Array.isArray(concerns) || concerns.length === 0) return;

    const listSection = document.createElement('div');
    listSection.className = 'concern-list-section';

    const listTitle = document.createElement('h3');
    listTitle.className   = 'concern-section-title';
    listTitle.textContent = 'Reported concerns';
    listSection.append(listTitle);

    concerns.forEach(concern => {
      const card = document.createElement('div');
      card.className = concern.status === 'OPEN'
        ? 'concern-card concern-card--open'
        : 'concern-card concern-card--reviewed';

      // Type badge + date row
      const cardHeader = document.createElement('div');
      cardHeader.className = 'concern-card-header';

      const typeBadge = document.createElement('span');
      typeBadge.className   = 'concern-type-badge';
      typeBadge.textContent = concern.type.replace(/_/g, ' ');

      const dateSpan = document.createElement('span');
      dateSpan.className   = 'concern-card-date';
      dateSpan.textContent = concern.createdAt
        ? new Date(concern.createdAt).toLocaleString()
        : '';

      cardHeader.append(typeBadge, dateSpan);
      card.append(cardHeader);

      // Note
      if (concern.note) {
        const notePara = document.createElement('p');
        notePara.className   = 'concern-card-note';
        notePara.textContent = concern.note;
        card.append(notePara);
      }

      // Reporter + status row
      const metaRow = document.createElement('div');
      metaRow.className = 'concern-card-meta';

      const reporter = document.createElement('span');
      reporter.textContent = `Reported by: ${concern.reportedBy}`;

      const statusBadge = document.createElement('span');
      statusBadge.className   = concern.status === 'OPEN'
        ? 'concern-status-badge concern-status-badge--open'
        : 'concern-status-badge concern-status-badge--reviewed';
      statusBadge.textContent = concern.status;

      metaRow.append(reporter, statusBadge);
      card.append(metaRow);

      // "Mark as reviewed" — GUARDIAN only, OPEN concerns only
      if (concern.status === 'OPEN' && getRoleFromToken() === 'GUARDIAN') {
        const reviewBtn = document.createElement('button');
        reviewBtn.type      = 'button';
        reviewBtn.className = 'btn btn-sm btn-outline-teal concern-review-btn';
        reviewBtn.textContent = 'Mark as reviewed';
        reviewBtn.addEventListener('click', async () => {
          reviewBtn.disabled = true;
          try {
            const r = await fetch(
              `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/concerns/${concern.id}/review`,
              {
                method: 'PUT',
                headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` }
              }
            );
            if (r.status === 401) { expireSession(); return; }
            if (!r.ok) { reviewBtn.disabled = false; return; }
            // Re-render the card with updated patient state
            const updatedPatient = await fetchPatient(patient.patientId);
            if (updatedPatient) renderTodayCare(updatedPatient);
            // Also refresh the list sidebar so the dot clears
            await loadPatients();
          } catch {
            reviewBtn.disabled = false;
          }
        });
        card.append(reviewBtn);
      }

      listSection.append(card);
    });

    todayCarePanel.append(listSection);

  } catch {
    // Concern list failing is non-fatal — the rest of the card is already shown
  }
}

/** Fetches one patient object by patientId. Returns null on any error. */
async function fetchPatient(patientId) {
  try {
    const r = await fetch(
      `${API_BASE}/patients/${encodeURIComponent(patientId)}`,
      { headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` } }
    );
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

// ── Medicines section ─────────────────────────────────────────────────────────

const TIME_ORDER = ['MORNING', 'AFTERNOON', 'EVENING'];
const TIME_LABEL = { MORNING: 'Morning', AFTERNOON: 'Afternoon', EVENING: 'Evening' };

/**
 * Fetches medicines for a patient and renders the medicines block
 * inside todayCarePanel.  Grouped by time of day with a "X/Y done" count.
 * GUARDIANs also see an "Add medicine" form.
 */
async function loadAndRenderMedicines(patient) {
  const wrapper = document.createElement('div');
  wrapper.className = 'medicine-section';

  // ── Section heading ───────────────────────────────────────────────────────
  const heading = document.createElement('h3');
  heading.className   = 'concern-section-title';
  heading.textContent = 'Medicines';
  wrapper.append(heading);

  todayCarePanel.append(wrapper);

  // ── Fetch ────────────────────────────────────────────────────────────────
  let medicines = [];
  try {
    const response = await fetch(
      `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/medicines`,
      { headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` } }
    );
    if (response.status === 401) { expireSession(); return; }
    if (response.ok) {
      const text = await response.text();
      medicines = text.trim() ? JSON.parse(text) : [];
    }
  } catch {
    // Non-fatal — show the add form even if list fails
  }

  // ── Summary count ────────────────────────────────────────────────────────
  if (medicines.length > 0) {
    const taken = medicines.filter(m => m.takenToday).length;
    const total = medicines.length;

    const countBadge = document.createElement('p');
    countBadge.className   = 'medicine-count-badge';
    countBadge.textContent = `${taken}/${total} taken today`;
    wrapper.append(countBadge);

    // Group by time of day
    const groups = {};
    TIME_ORDER.forEach(t => { groups[t] = []; });
    medicines.forEach(m => {
      const key = TIME_ORDER.includes(m.timeOfDay) ? m.timeOfDay : 'MORNING';
      groups[key].push(m);
    });

    TIME_ORDER.forEach(timeKey => {
      const group = groups[timeKey];
      if (group.length === 0) return;

      const groupEl = document.createElement('div');
      groupEl.className = 'medicine-group';

      const groupLabel = document.createElement('p');
      groupLabel.className   = 'medicine-group-label';
      groupLabel.textContent = TIME_LABEL[timeKey];
      groupEl.append(groupLabel);

      group.forEach(med => {
        const row = document.createElement('div');
        row.className = med.takenToday ? 'medicine-row medicine-row--done' : 'medicine-row';

        const info = document.createElement('div');
        info.className = 'medicine-info';

        const dot = document.createElement('span');
        dot.className = med.takenToday ? 'medicine-dot medicine-dot--done' : 'medicine-dot';

        const nameSpan = document.createElement('span');
        nameSpan.className   = 'medicine-name';
        nameSpan.textContent = med.name;

        const dosageSpan = document.createElement('span');
        dosageSpan.className   = 'medicine-dosage';
        dosageSpan.textContent = med.dosage || '';

        info.append(dot, nameSpan, dosageSpan);
        row.append(info);

        // "Mark taken" button — shown only when not already taken today
        if (!med.takenToday) {
          const takenBtn = document.createElement('button');
          takenBtn.type      = 'button';
          takenBtn.className = 'btn btn-sm btn-outline-teal medicine-taken-btn';
          takenBtn.textContent = 'Mark taken';
          takenBtn.addEventListener('click', async () => {
            takenBtn.disabled = true;
            try {
              const r = await fetch(
                `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/medicines/${med.id}/taken`,
                {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` }
                }
              );
              if (r.status === 401) { expireSession(); return; }
              if (r.ok) {
                // Re-render the full card so counts and dots update
                const updated = await fetchPatient(patient.patientId);
                if (updated) renderTodayCare(updated);
              }
            } catch {
              takenBtn.disabled = false;
            }
          });
          row.append(takenBtn);
        }

        groupEl.append(row);
      });

      wrapper.append(groupEl);
    });

  } else {
    const empty = document.createElement('p');
    empty.className   = 'medicine-empty';
    empty.textContent = 'No medicines recorded.';
    wrapper.append(empty);
  }

  // ── Add medicine form (GUARDIAN only) ─────────────────────────────────────
  if (getRoleFromToken() !== 'GUARDIAN') return;

  const addToggleBtn = document.createElement('button');
  addToggleBtn.type      = 'button';
  addToggleBtn.className = 'btn btn-sm btn-outline-teal';
  addToggleBtn.style.marginTop = '12px';
  addToggleBtn.textContent = '+ Add medicine';
  wrapper.append(addToggleBtn);

  const formCard = document.createElement('div');
  formCard.className = 'medicine-add-form';
  formCard.hidden    = true;
  wrapper.append(formCard);

  addToggleBtn.addEventListener('click', () => {
    formCard.hidden = !formCard.hidden;
  });

  // Name
  const nameInput = document.createElement('input');
  nameInput.type        = 'text';
  nameInput.placeholder = 'Medicine name';
  nameInput.className   = 'medicine-add-input';

  // Dosage
  const dosageInput = document.createElement('input');
  dosageInput.type        = 'text';
  dosageInput.placeholder = 'Dosage (e.g. 100mg)';
  dosageInput.className   = 'medicine-add-input';

  // Time of day select
  const timeSelect = document.createElement('select');
  timeSelect.className = 'app-select medicine-add-select';
  TIME_ORDER.forEach(t => {
    const opt = document.createElement('option');
    opt.value       = t;
    opt.textContent = TIME_LABEL[t];
    timeSelect.append(opt);
  });

  // Error message
  const addMsg = document.createElement('p');
  addMsg.className = 'app-message';

  // Save button
  const saveBtn = document.createElement('button');
  saveBtn.type      = 'button';
  saveBtn.className = 'btn btn-teal btn-sm';
  saveBtn.textContent = 'Save';

  saveBtn.addEventListener('click', async () => {
    setMessage(addMsg, '');
    if (!nameInput.value.trim()) {
      setMessage(addMsg, 'Medicine name is required.');
      return;
    }
    saveBtn.disabled = true;
    try {
      const r = await fetch(
        `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/medicines`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`
          },
          body: JSON.stringify({
            name:      nameInput.value.trim(),
            dosage:    dosageInput.value.trim(),
            timeOfDay: timeSelect.value
          })
        }
      );
      if (r.status === 401) { expireSession(); return; }
      if (!r.ok) {
        setMessage(addMsg, 'Could not save medicine. Please try again.');
        saveBtn.disabled = false;
        return;
      }
      // Re-render the full care card to show the new medicine
      const updated = await fetchPatient(patient.patientId);
      if (updated) renderTodayCare(updated);
    } catch {
      setMessage(addMsg, 'Cannot reach the server. Is it running?');
      saveBtn.disabled = false;
    }
  });

  formCard.append(nameInput, dosageInput, timeSelect, addMsg, saveBtn);
}

// ── Appointments section ──────────────────────────────────────────────────────

/**
 * Fetches upcoming appointments and renders:
 *   - The next appointment as a highlighted card.
 *   - All remaining upcoming ones in a compact list.
 *   - A GUARDIAN-only "Add appointment" form.
 */
async function loadAndRenderAppointments(patient) {
  const wrapper = document.createElement('div');
  wrapper.className = 'appt-section';

  const heading = document.createElement('h3');
  heading.className   = 'concern-section-title';
  heading.textContent = 'Appointments';
  wrapper.append(heading);

  todayCarePanel.append(wrapper);

  // ── Fetch ────────────────────────────────────────────────────────────────
  let appointments = [];
  try {
    const response = await fetch(
      `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/appointments`,
      { headers: { Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}` } }
    );
    if (response.status === 401) { expireSession(); return; }
    if (response.ok) {
      const text = await response.text();
      appointments = text.trim() ? JSON.parse(text) : [];
    }
  } catch {
    // Non-fatal
  }

  // ── Next appointment card ────────────────────────────────────────────────
  if (appointments.length > 0) {
    const next = appointments[0];
    const nextCard = document.createElement('div');
    nextCard.className = 'appt-next-card';

    const label = document.createElement('p');
    label.className   = 'appt-next-label';
    label.textContent = 'Next appointment';
    nextCard.append(label);

    const dtSpan = document.createElement('p');
    dtSpan.className   = 'appt-next-datetime';
    dtSpan.textContent = formatDateTime(next.dateTime);
    nextCard.append(dtSpan);

    if (next.doctorName) {
      const drSpan = document.createElement('p');
      drSpan.className   = 'appt-next-doctor';
      drSpan.textContent = next.doctorName;
      nextCard.append(drSpan);
    }

    if (next.notes) {
      const notesSpan = document.createElement('p');
      notesSpan.className   = 'appt-next-notes';
      notesSpan.textContent = next.notes;
      nextCard.append(notesSpan);
    }

    wrapper.append(nextCard);

    // Further upcoming appointments (beyond the first)
    if (appointments.length > 1) {
      const moreList = document.createElement('ul');
      moreList.className = 'appt-more-list';

      appointments.slice(1).forEach(appt => {
        const li = document.createElement('li');
        li.className = 'appt-more-item';

        const dtPart = document.createElement('span');
        dtPart.className   = 'appt-more-datetime';
        dtPart.textContent = formatDateTime(appt.dateTime);

        const drPart = document.createElement('span');
        drPart.className   = 'appt-more-doctor';
        drPart.textContent = appt.doctorName || '';

        li.append(dtPart, drPart);
        moreList.append(li);
      });

      wrapper.append(moreList);
    }
  } else {
    const empty = document.createElement('p');
    empty.className   = 'appt-empty';
    empty.textContent = 'No upcoming appointments.';
    wrapper.append(empty);
  }

  // ── Add appointment form (GUARDIAN only) ─────────────────────────────────
  if (getRoleFromToken() !== 'GUARDIAN') return;

  const addToggleBtn = document.createElement('button');
  addToggleBtn.type        = 'button';
  addToggleBtn.className   = 'btn btn-sm btn-outline-teal';
  addToggleBtn.style.marginTop = '12px';
  addToggleBtn.textContent = '+ Add appointment';
  wrapper.append(addToggleBtn);

  const formCard = document.createElement('div');
  formCard.className = 'appt-add-form';
  formCard.hidden    = true;
  wrapper.append(formCard);

  addToggleBtn.addEventListener('click', () => {
    formCard.hidden = !formCard.hidden;
  });

  // Doctor name
  const drInput = document.createElement('input');
  drInput.type        = 'text';
  drInput.placeholder = 'Doctor name';
  drInput.className   = 'medicine-add-input';

  // Date + time — native datetime-local input
  const dtInput = document.createElement('input');
  dtInput.type      = 'datetime-local';
  dtInput.className = 'medicine-add-input';

  // Notes
  const notesInput = document.createElement('textarea');
  notesInput.placeholder = 'Notes (optional)';
  notesInput.className   = 'concern-note-input';
  notesInput.rows        = 2;

  // Error message
  const addMsg = document.createElement('p');
  addMsg.className = 'app-message';

  // Save button
  const saveBtn = document.createElement('button');
  saveBtn.type        = 'button';
  saveBtn.className   = 'btn btn-teal btn-sm';
  saveBtn.textContent = 'Save';

  saveBtn.addEventListener('click', async () => {
    setMessage(addMsg, '');
    if (!dtInput.value) {
      setMessage(addMsg, 'Date and time are required.');
      return;
    }
    // datetime-local gives "2026-12-20T10:30" — append ":00" for ISO-8601
    const isoDateTime = dtInput.value.length === 16
      ? dtInput.value + ':00'
      : dtInput.value;

    saveBtn.disabled = true;
    try {
      const r = await fetch(
        `${API_BASE}/patients/${encodeURIComponent(patient.patientId)}/appointments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`
          },
          body: JSON.stringify({
            doctorName: drInput.value.trim(),
            dateTime:   isoDateTime,
            notes:      notesInput.value.trim()
          })
        }
      );
      if (r.status === 401) { expireSession(); return; }
      if (!r.ok) {
        setMessage(addMsg, 'Could not save appointment. Please try again.');
        saveBtn.disabled = false;
        return;
      }
      // Re-render the full care card to show the new appointment
      const updated = await fetchPatient(patient.patientId);
      if (updated) renderTodayCare(updated);
    } catch {
      setMessage(addMsg, 'Cannot reach the server. Is it running?');
      saveBtn.disabled = false;
    }
  });

  formCard.append(drInput, dtInput, notesInput, addMsg, saveBtn);
}

/**
 * Formats a LocalDateTime array or ISO string from the backend
 * into a readable date+time string.
 * Spring serialises LocalDateTime as an array: [2026,12,20,10,30,0]
 * or as a string depending on Jackson config.
 */
function formatDateTime(raw) {
  if (!raw) return '';
  try {
    // Array form from Spring default Jackson: [year, month, day, hour, minute, second?, nano?]
    if (Array.isArray(raw)) {
      const [y, mo, d, h, mi] = raw;
      return new Date(y, mo - 1, d, h, mi).toLocaleString();
    }
    // String form
    return new Date(raw).toLocaleString();
  } catch {
    return String(raw);
  }
}
