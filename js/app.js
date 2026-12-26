import {
  generateCaseId,
  generateCaseNumber,
  listAllAnimals,
  listAllCases,
  loadClinicalRuleConfig,
  loadEvidenceDatabase,
  loadMedicinesMaster,
  loadRegulatoryRules,
  loadSettings,
  saveCaseRecord,
  saveSettings,
} from './db/storage.js';
import { getAllMedicines } from './data/medicines.js';
import { recheckDatabaseCompliance } from './data/regulations.js';
import { runDiagnosticEngine } from './engine/diagnosticEngine.js';
import { runTreatmentEngine } from './engine/treatmentEngine.js';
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
import { renderCultureUpdate } from './ui/cultureUpdate.js';
import { renderAdminPanel } from './ui/admin.js';

function registerServiceWorker() {
  if (
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1')
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function refreshData() {
  const [animals, cases, regulatoryRules, clinicalRuleConfig, evidenceDb] = await Promise.all([
    listAllAnimals(),
    listAllCases(),
    loadRegulatoryRules(),
    loadClinicalRuleConfig(),
    loadEvidenceDatabase(),
    loadMedicinesMaster(),
  ]);
  state.animals = animals;
  state.cases = cases;
  state.regulatoryRules = regulatoryRules;
  state.clinicalRuleConfig = clinicalRuleConfig;
  state.evidenceDb = evidenceDb;
  state.complianceAudit = recheckDatabaseCompliance(getAllMedicines(), regulatoryRules);
}

const actions = {
  navigate(route) {
    state.route = route;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
  rerenderShell() {
    renderApp();
  },
  refreshData,
  startNewExam(prefillAnimal = null) {
    state.draft = createEmptyDraft(prefillAnimal);
    state.activeCaseRecord = null;
    state.route = 'step1';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
  async runAndShowDiagnosis() {
    const t = getTranslations(state.settings.language);
    const d = state.draft;

    const engineInput = {
      animal: d.animal,
      symptoms: d.symptoms,
      hadPreviousAntibiotics: d.hadPreviousAntibiotics,
      previousAntibiotics: d.previousAntibiotics,
      culture: d.culture,
      regulatoryRules: state.regulatoryRules,
      evidenceDb: state.evidenceDb,
      clinicalRuleConfig: state.clinicalRuleConfig,
    };

    const diagnosis = runDiagnosticEngine(engineInput);
    const treatmentPlan = runTreatmentEngine({ ...engineInput, diagnosis });

    const existing = d.editingCaseId ? state.cases.find((c) => c.id === d.editingCaseId) : null;
    const id = d.editingCaseId || generateCaseId();
    const caseNumber = d.editingCaseNumber || (await generateCaseNumber());
    const now = new Date().toISOString();

    const record = {
      id,
      caseNumber,
      createdAt: d.createdAt || now,
      updatedAt: now,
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
      originalPreliminaryAssessment:
        existing?.originalPreliminaryAssessment ||
        (!d.culture.performed ? { capturedAt: now, diagnosis, treatmentPlan } : null),
      revisedAssessment: existing?.revisedAssessment || null,
      cultureComparison: existing?.cultureComparison || null,
      diagnosis,
      treatmentPlan,
      notes: d.notes || '',
    };

    const saved = await saveCaseRecord(record);
    d.editingCaseId = saved.id;
    d.editingCaseNumber = saved.caseNumber;
    d.createdAt = saved.createdAt;
    state.activeCaseRecord = saved;
    await refreshData();
    showToast(t.caseSavedToast);
    state.route = 'step3';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
  openSavedCase(caseId) {
    const found = state.cases.find((c) => c.id === caseId);
    if (!found) return;
    state.activeCaseRecord = found;
    state.route = 'step3';
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
  editSavedCase(caseId, targetStep = 'step1') {
    const found = state.cases.find((c) => c.id === caseId);
    if (!found) return;
    state.draft = {
      editingCaseId: found.id,
      editingCaseNumber: found.caseNumber,
      createdAt: found.createdAt,
      animal: { state: 'Haryana', ...found.animal },
      symptoms: {
        ...found.symptoms,
        udderSymptoms: [...(found.symptoms?.udderSymptoms || [])],
        milkAppearance: [...(found.symptoms?.milkAppearance || [])],
        generalCondition: [...(found.symptoms?.generalCondition || [])],
        affectedQuarters: [...(found.symptoms?.affectedQuarters || [])],
      },
      hadPreviousAntibiotics: Boolean(found.hadPreviousAntibiotics),
      previousAntibiotics: (found.previousAntibiotics || []).map((p) => ({ ...p })),
      culture: {
        status: found.culture?.status || (found.culture?.performed ? 'yes' : 'no'),
        performed: Boolean(found.culture?.performed),
        noGrowth: Boolean(found.culture?.noGrowth),
        organismIdentified: found.culture?.organismIdentified || '',
        organismGroup: found.culture?.organismGroup || 'unknown',
        gramType: found.culture?.gramType || 'other',
        sensitiveAntibiotics: [...(found.culture?.sensitiveAntibiotics || [])],
        resistantAntibiotics: [...(found.culture?.resistantAntibiotics || [])],
        intermediateAntibiotics: [...(found.culture?.intermediateAntibiotics || [])],
        labDate: found.culture?.labDate || '',
        labName: found.culture?.labName || '',
        labReportImage: found.culture?.labReportImage || null,
        labReportPdf: found.culture?.labReportPdf || null,
      },
      alternativeTreatments: (found.alternativeTreatments || []).map((a) => ({ ...a })),
      notes: found.notes || '',
    };
    state.route = targetStep;
    renderApp();
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
};

function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;
  const lang = state.settings.language;
  const mode = state.settings.mode;
  const t = getTranslations(lang);
  document.documentElement.lang = lang;
  document.title = t.appName;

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
      <button type="button" class="nav-item ${state.route === 'history' || state.route === 'cultureUpdate' ? 'active' : ''}" data-nav="history">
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
      <button type="button" class="nav-item ${state.route === 'about' || state.route === 'admin' ? 'active' : ''}" data-nav="about">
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
        actions.startNewExam();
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
  else if (state.route === 'cultureUpdate') renderCultureUpdate(main, actions);
  else if (state.route === 'history') renderHistoryView(main, actions);
  else if (state.route === 'settings') renderSettingsView(main, actions);
  else if (state.route === 'about') renderAboutView(main, actions);
  else if (state.route === 'admin') renderAdminPanel(main, actions);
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
