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
      animalName: prefillAnimal?.animalName || '',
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
  saveStatus: 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  lastSavedAt: null,
  saveError: '',
  hasUnsavedDraft: false,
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

export function getSaveStatusMeta(t) {
  const s = state.saveStatus;
  if (s === 'saving') {
    return { text: t.saveStatusSaving, bg: '#E0F2FE', fg: '#0F4C81', border: '#93C5FD' };
  }
  if (s === 'saved') {
    return { text: t.saveStatusSaved, bg: '#DCFCE7', fg: '#166534', border: '#86EFAC' };
  }
  if (s === 'error') {
    return { text: t.saveStatusFailed, bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5' };
  }
  return { text: t.saveStatusAutoReady, bg: '#F8FAFC', fg: '#475569', border: '#CBD5E1' };
}

export function renderSaveBarHtml(t, saveIconHtml = '') {
  const meta = getSaveStatusMeta(t);
  return `
    <div id="ar-save-bar" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;margin:0 0 10px;border-radius:10px;background:${meta.bg};border:1px solid ${meta.border};color:${meta.fg};">
      <span id="ar-save-status" role="status" aria-live="polite" style="font-size:0.8rem;font-weight:700;min-width:0;">${escapeHtml(meta.text)}</span>
      <button type="button" class="btn btn-primary btn-sm" id="btn-manual-save" style="flex-shrink:0;min-height:36px;padding:6px 14px;">
        ${saveIconHtml} ${escapeHtml(t.saveBtnLabel)}
      </button>
    </div>
  `;
}

export function updateSaveStatusDom(t) {
  const bar = document.getElementById('ar-save-bar');
  const txt = document.getElementById('ar-save-status');
  if (!bar || !txt) return;
  const meta = getSaveStatusMeta(t);
  bar.style.background = meta.bg;
  bar.style.borderColor = meta.border;
  bar.style.color = meta.fg;
  txt.textContent = meta.text;
}

