/* CareBridge — Phase 3: roles, register form, Guardian-only add-patient */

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
