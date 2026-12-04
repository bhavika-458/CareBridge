/* CareBridge — Phase 1: login, patient list, Today's Care card */

const API_BASE = 'http://localhost:8080';
const TOKEN_KEY = 'carebridgeToken';

// DOM references
const loginView      = document.getElementById('login-view');
const patientsView   = document.getElementById('patients-view');
const loginForm      = document.getElementById('login-form');
const loginMessage   = document.getElementById('login-message');
const patientsMessage = document.getElementById('patients-message');
const patientList    = document.getElementById('patient-list');
const todayCarePanel = document.getElementById('today-care-panel');
const logoutButton   = document.getElementById('logout-button');
const lookupForm     = document.getElementById('lookup-form');
const lookupInput    = document.getElementById('lookup-input');
const lookupMessage  = document.getElementById('lookup-message');

// ── Boot ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  loginForm.addEventListener('submit', handleLogin);
  logoutButton.addEventListener('click', handleLogout);
  lookupForm.addEventListener('submit', handleLookup);

  // Resume session if a token is already stored
  if (sessionStorage.getItem(TOKEN_KEY)) {
    showPatientsView();
    loadPatients();
  }
});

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

    const text = await response.text();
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
      // Current backend returns 200 with an empty body when patientId is unknown
      // (Phase 3 fixes this to 404 — handle both cases gracefully here)
      setMessage(lookupMessage, 'Could not look up that patient.');
      return;
    }

    const text = await response.text();
    if (!text.trim()) {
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

    // Coral dot indicator if there is an active concern
    if (patient.hasActiveConcern) {
      const dot = document.createElement('span');
      dot.className   = 'concern-dot';
      dot.title       = 'Active concern';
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

  // Heading
  const heading = document.createElement('div');
  heading.className = 'care-card-heading';
  const title = document.createElement('h2');
  title.id          = 'today-care-title';
  title.textContent = "Today's Care";
  heading.append(title);
  todayCarePanel.append(heading);

  // Status banner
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

  // Detail list
  const dl = document.createElement('dl');
  dl.className = 'patient-details';
  addDetail(dl, 'Name',       patient.name);
  addDetail(dl, 'Patient ID', patient.patientId);
  addDetail(dl, 'Room',       patient.room);
  addDetail(dl, 'Condition',  patient.condition);
  addDetail(dl, 'Mood',       patient.mood);
  // Doctor only when registered with the facility
  if (patient.facilityRegistered) {
    addDetail(dl, 'Doctor', patient.doctorName);
  }
  todayCarePanel.append(dl);
}

// Add a dt/dd pair to a definition list
function addDetail(list, label, value) {
  const row  = document.createElement('div');
  row.className = 'patient-detail';
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = label;
  dd.textContent = value || 'Not provided';
  row.append(dt, dd);
  list.append(row);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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

function showPatientsView() {
  loginView.hidden    = true;
  patientsView.hidden = false;
  logoutButton.hidden = false;
}

function showLoginView(message) {
  patientsView.hidden = true;
  loginView.hidden    = false;
  logoutButton.hidden = true;
  patientList.replaceChildren();
  showEmptyCare('Select a patient to see their care summary.');
  setMessage(patientsMessage, '');
  setMessage(lookupMessage, '');
  setMessage(loginMessage, message);
}

// Called when the server returns 401 on a protected request
function expireSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  showLoginView('Session expired, please log in again.');
}

function handleLogout() {
  sessionStorage.removeItem(TOKEN_KEY);
  loginForm.reset();
  showLoginView('');
}

function setMessage(element, text) {
  element.textContent = text;
}
