import { DEFAULT_SETTINGS } from '../db/storage.js';
import { DEFAULT_REGULATORY_RULES } from '../data/regulations.js';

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
    },
    alternativeTreatments: [],
    notes: '',
  };
}

export const state = {
  route: 'home', // home | step1 | step2 | step3 | history | settings | about
  settings: { ...DEFAULT_SETTINGS },
  regulatoryRules: DEFAULT_REGULATORY_RULES.map((r) => ({ ...r })),
  animals: [],
  cases: [],
  draft: createEmptyDraft(),
  activeCaseRecord: null, // CaseRecord currently displayed on Step 3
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
