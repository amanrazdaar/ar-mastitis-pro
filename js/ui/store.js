import { DEFAULT_CLINICAL_RULE_CONFIG, DEFAULT_SETTINGS } from '../db/storage.js';
import { DEFAULT_REGULATORY_RULES } from '../data/regulations.js';
import {
  DEFAULT_PREVALENCE,
  DEFAULT_SENSITIVITY,
  DEFAULT_STUDIES,
} from '../data/evidenceDb.js';

export function createEmptyDraft(prefillAnimal = null) {
  return {
    editingCaseId: null,
    editingCaseNumber: null,
    createdAt: null,
    animal: {
      animalId: prefillAnimal?.animalId || '',
      species: prefillAnimal?.species || 'cow',
      breed: prefillAnimal?.breed || '',
      lactationNumber: prefillAnimal?.lactationNumber ?? '',
      calvingDate: prefillAnimal?.calvingDate || '',
      lactationStatus: prefillAnimal?.lactationStatus || 'lactating',
      state: prefillAnimal?.state || 'Haryana',
    },
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: [],
      milkAppearance: [],
      generalCondition: [],
      otherGeneralConditionText: '',
      affectedQuarters: [],
      milkPhoto1: null,
      milkPhoto2: null,
    },
    hadPreviousAntibiotics: false,
    previousAntibiotics: [],
    culture: {
      status: 'no', // 'no' | 'yes' | 'pending'
      performed: false,
      noGrowth: false,
      organismIdentified: '',
      organismGroup: 'unknown',
      gramType: 'other',
      sensitiveAntibiotics: [],
      resistantAntibiotics: [],
      intermediateAntibiotics: [],
      labDate: '',
      labName: '',
      labReportImage: null,
      labReportPdf: null, // { name, sizeBytes, dataUrl }
    },
    alternativeTreatments: [],
    notes: '',
  };
}

export const state = {
  route: 'home', // home | step1 | step2 | step3 | history | settings | about | cultureUpdate | admin
  settings: { ...DEFAULT_SETTINGS },
  regulatoryRules: DEFAULT_REGULATORY_RULES.map((r) => ({ ...r })),
  clinicalRuleConfig: { ...DEFAULT_CLINICAL_RULE_CONFIG, weights: { ...DEFAULT_CLINICAL_RULE_CONFIG.weights } },
  evidenceDb: {
    studies: DEFAULT_STUDIES.map((s) => ({ ...s })),
    prevalence: DEFAULT_PREVALENCE.map((p) => ({ ...p })),
    sensitivity: DEFAULT_SENSITIVITY.map((r) => ({ ...r })),
  },
  animals: [],
  cases: [],
  draft: createEmptyDraft(),
  activeCaseRecord: null,
  cultureUpdateCaseId: null,
  historySearch: '',
  historySpeciesFilter: 'all',
  toastMessage: '',
};

let toastTimer = null;
const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  for (const fn of listeners) fn(state);
}

export function showToast(msg, durationMs = 2800) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = `<div class="toast">${escapeHtml(msg)}</div>`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    root.innerHTML = '';
  }, durationMs);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
