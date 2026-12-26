import { runDiagnosticEngine } from './engine/diagnosticEngine.js';
import { runTreatmentEngine } from './engine/treatmentEngine.js';
import { MEDICINES } from './data/medicines.js';
import { recheckDatabaseCompliance } from './data/regulations.js';
import {
  generateCaseId,
  generateCaseNumber,
  listAllAnimals,
  listAllCases,
  loadRegulatoryRules,
  loadSettings,
  saveCaseRecord,
  saveSettings,
} from './db/storage.js';
import { getTranslations } from './i18n/index.js';
import { ICONS } from './utils/icons.js';
import { createEmptyDraft, escapeHtml, showToast, state } from './ui/store.js';
import { renderFirstLaunchModal } from './ui/firstLaunch.js';
import { renderHomeView } from './ui/home.js';
import { renderStep1 } from './ui/step1.js';
import { renderStep2 } from './ui/step2.js';
import { renderStep3 } from './ui/step3.js';
import { renderHistoryView } from './ui/history.js';
import { renderSettingsView } from './ui/settings.js';
import { renderAboutView } from './ui/about.js';

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function refreshData() {
  const [animals, cases, rules] = await Promise.all([
    listAllAnimals(),
    listAllCases(),
    loadRegulatoryRules(),
  ]);
  state.animals = animals;
  state.cases = cases;
  state.regulatoryRules = rules;
  state.complianceAudit = recheckDatabaseCompliance(MEDICINES, rules);
}

function buildCaseRecordFromDraft(caseId, caseNumber, createdAt) {
  const d = state.draft;
  const diagnosis = runDiagnosticEngine({
    animal: d.animal,
    symptoms: d.symptoms,
    hadPreviousAntibiotics: d.hadPreviousAntibiotics,
    previousAntibiotics: d.previousAntibiotics,
    culture: d.culture,
  });

  const treatmentPlan = runTreatmentEngine({
    animal: d.animal,
    diagnosis,
    hadPreviousAntibiotics: d.hadPreviousAntibiotics,
    previousAntibiotics: d.previousAntibiotics,
    culture: d.culture,
    regulatoryRules: state.regulatoryRules,
  });

  return {
    id: caseId,
    caseNumber,
    createdAt,
    updatedAt: new Date().toISOString(),
    modeUsed: state.settings.mode,
    languageUsed: state.settings.language,
    animal: { ...d.animal },
    symptoms: { ...d.symptoms },
    hadPreviousAntibiotics: d.hadPreviousAntibiotics,
    previousAntibiotics: d.previousAntibiotics.map((p) => ({ ...p })),
    culture: {
      ...d.culture,
      sensitiveAntibiotics: [...(d.culture.sensitiveAntibiotics || [])],
      resistantAntibiotics: [...(d.culture.resistantAntibiotics || [])],
      intermediateAntibiotics: [...(d.culture.intermediateAntibiotics || [])],
    },
    alternativeTreatments: d.alternativeTreatments.map((a) => ({ ...a })),
    diagnosis,
    treatmentPlan,
    notes: d.notes || '',
  };
}

const actions = {
  navigate(route) {
    state.route = route;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },

  async runAndShowDiagnosis() {
    const id = state.draft.editingCaseId || generateCaseId();
    const caseNumber = state.draft.editingCaseNumber || (await generateCaseNumber());
    const createdAt = state.draft.createdAt || new Date().toISOString();
    state.activeCaseRecord = buildCaseRecordFromDraft(id, caseNumber, createdAt);
    state.route = 'step3';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },

  async saveActiveCase() {
    if (!state.activeCaseRecord) return;
    const saved = await saveCaseRecord(state.activeCaseRecord);
    state.activeCaseRecord = saved;
    state.draft.editingCaseId = saved.id;
    state.draft.editingCaseNumber = saved.caseNumber;
    state.draft.createdAt = saved.createdAt;
    await refreshData();
    const t = getTranslations(state.settings.language);
    showToast(`${t.savedSuccessfully} (${saved.caseNumber})`);
    renderApp();
  },

  openSavedCase(caseId) {
    const found = state.cases.find((c) => c.id === caseId);
    if (!found) return;
    state.activeCaseRecord = found;
    state.route = 'step3';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },

  editSavedCase(caseId) {
    const found = state.cases.find((c) => c.id === caseId);
    if (!found) return;
    state.draft = {
      editingCaseId: found.id,
      editingCaseNumber: found.caseNumber,
      createdAt: found.createdAt,
      animal: { ...found.animal },
      symptoms: { ...found.symptoms },
      hadPreviousAntibiotics: found.hadPreviousAntibiotics,
      previousAntibiotics: (found.previousAntibiotics || []).map((p) => ({ ...p })),
      culture: {
        ...found.culture,
        sensitiveAntibiotics: [...(found.culture?.sensitiveAntibiotics || [])],
        resistantAntibiotics: [...(found.culture?.resistantAntibiotics || [])],
        intermediateAntibiotics: [...(found.culture?.intermediateAntibiotics || [])],
      },
      alternativeTreatments: (found.alternativeTreatments || []).map((a) => ({ ...a })),
      notes: found.notes || '',
    };
    state.activeCaseRecord = found;
    state.route = 'step1';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },

  refreshData,
  rerenderAll() {
    renderApp();
  },
};

function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;
  const lang = state.settings.language;
  const mode = state.settings.mode;
  const t = getTranslations(lang);
  document.documentElement.lang = lang;

  const isExam = state.route === 'step1' || state.route === 'step2' || state.route === 'step3';

  root.innerHTML = `
    <header class="app-header">
      <button type="button" class="header-brand" id="hdr-home">
        <img src="./public/logo.png" alt="AR Mastitis Pro Logo" class="header-logo" />
        <div>
          <div class="header-title">${escapeHtml(t.appName)}</div>
          <div class="header-sub">${ICONS.wifiOff(12)} ${escapeHtml(mode === 'vet' ? t.modeVetShort : t.modeFarmerShort)} · ${escapeHtml(t.offlineReady)}</div>
        </div>
      </button>
      <div class="header-actions">
        <button type="button" class="pill-toggle" id="hdr-lang-btn" title="Switch language">
          ${ICONS.globe(14)} ${lang === 'en' ? 'हिन्दी' : 'EN'}
        </button>
      </div>
    </header>

    <main class="app-main" id="main-view"></main>

    <nav class="bottom-nav" aria-label="Main navigation">
      <button type="button" class="nav-item ${state.route === 'home' ? 'active' : ''}" data-nav="home">
        <span class="nav-icon-wrap">${ICONS.home(20)}</span>
        <span>${escapeHtml(t.navHome)}</span>
      </button>
      <button type="button" class="nav-item ${state.route === 'history' ? 'active' : ''}" data-nav="history">
        <span class="nav-icon-wrap">${ICONS.history(20)}</span>
        <span>${escapeHtml(t.navHistory)}</span>
      </button>
      <button type="button" class="nav-item primary-fab ${isExam ? 'active' : ''}" data-nav="new">
        <span class="nav-icon-wrap">${ICONS.plus(22)}</span>
        <span>${escapeHtml(t.navNewCase)}</span>
      </button>
      <button type="button" class="nav-item ${state.route === 'settings' ? 'active' : ''}" data-nav="settings">
        <span class="nav-icon-wrap">${ICONS.settings(20)}</span>
        <span>${escapeHtml(t.navSettings)}</span>
      </button>
      <button type="button" class="nav-item ${state.route === 'about' ? 'active' : ''}" data-nav="about">
        <span class="nav-icon-wrap">${ICONS.info(20)}</span>
        <span>${escapeHtml(t.navAbout)}</span>
      </button>
    </nav>
  `;

  root.querySelector('#hdr-home')?.addEventListener('click', () => actions.navigate('home'));
  root.querySelector('#hdr-lang-btn')?.addEventListener('click', async () => {
    state.settings.language = state.settings.language === 'en' ? 'hi' : 'en';
    await saveSettings(state.settings);
    renderApp();
  });

  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      if (target === 'new') {
        state.draft = createEmptyDraft();
        state.activeCaseRecord = null;
        actions.navigate('step1');
      } else {
        actions.navigate(target);
      }
    });
  });

  const main = root.querySelector('#main-view');
  if (state.route === 'home') renderHomeView(main, actions);
  else if (state.route === 'step1') renderStep1(main, actions);
  else if (state.route === 'step2') renderStep2(main, actions);
  else if (state.route === 'step3') renderStep3(main, actions);
  else if (state.route === 'history') renderHistoryView(main, actions);
  else if (state.route === 'settings') renderSettingsView(main, actions);
  else if (state.route === 'about') renderAboutView(main);
}

async function bootstrap() {
  state.settings = await loadSettings();
  await refreshData();
  registerServiceWorker();
  renderApp();

  if (!state.settings.onboardingComplete || !state.settings.disclaimerAccepted) {
    renderFirstLaunchModal(() => {
      renderApp();
    });
  }
}

bootstrap();
