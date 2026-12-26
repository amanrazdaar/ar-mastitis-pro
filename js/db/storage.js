import { DEFAULT_REGULATORY_RULES } from '../data/regulations.js';
import { KNOWLEDGE_BASE_VERSION } from '../data/researchSources.js';
import { MEDICINES, setActiveMedicines } from '../data/medicines.js';
import {
  EVIDENCE_DB_VERSION,
  DEFAULT_STUDIES,
  DEFAULT_PREVALENCE,
  DEFAULT_SENSITIVITY,
} from '../data/evidenceDb.js';

const DB_NAME = 'ar_mastitis_pro_db';
const DB_VERSION = 2;

export const DEFAULT_CLINICAL_RULE_CONFIG = {
  version: '1.0.0-provisional',
  note: 'Provisional development scoring weights — NOT clinically validated. Editable by authorized AR Admin only.',
  weights: {
    watery_coliform: 4,
    watery_klebsiella: 3,
    watery_other_coliform: 2,
    systemic_coliform: 3,
    systemic_klebsiella: 2,
    clots_staph_aureus: 2,
    clots_strep: 2,
    blood_severe_staph_aureus: 3,
    chronic_staph_aureus: 3,
    chronic_mycoplasma: 2,
    multi_watery_mycoplasma: 3,
    pus_trueperella: 3,
    prior_fail_yeast: 2,
    prior_fail_mycoplasma: 2,
  },
  updatedAt: null,
};

export const DEFAULT_SETTINGS = {
  language: 'en',
  mode: 'vet',
  accessModeLocked: false,
  disclaimerAccepted: false,
  disclaimerAcceptedAt: null,
  onboardingComplete: false,
  arWhatsAppNumber: '', // Admin-configured ONLY — never invented!
  knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
  evidenceDbVersion: EVIDENCE_DB_VERSION,
  medicineDbVersion: '1.0.0-2026.12',
  regulatoryDbVersion: '1.0.0-SO3224E',
  clinicalRulesVersion: DEFAULT_CLINICAL_RULE_CONFIG.version,
  lastBackupAt: null,
  registration: null,
  // Public ECDSA P-256 verification key (JWK) may be configured by AR Admin for signed update packages.
  // Private signing key is NEVER embedded in public client code.
  updatePublicKeyJwk: null,
  defaultState: 'Haryana',
};

let cachedDb = null;

function openDatabase() {
  if (cachedDb) return Promise.resolve(cachedDb);
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // v1 stores — preserved non-destructively!
      if (!db.objectStoreNames.contains('animals')) {
        const animals = db.createObjectStore('animals', { keyPath: 'animalId' });
        animals.createIndex('by-species', 'species', { unique: false });
        animals.createIndex('by-updated', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('cases')) {
        const cases = db.createObjectStore('cases', { keyPath: 'id' });
        cases.createIndex('by-animal', 'animal.animalId', { unique: false });
        cases.createIndex('by-created', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta');
      }
      // v2 stores — Haryana–Punjab Master Evidence DB + version/rollback history
      if (!db.objectStoreNames.contains('evidence_studies')) {
        const studies = db.createObjectStore('evidence_studies', { keyPath: 'studyId' });
        studies.createIndex('by-state', 'state', { unique: false });
      }
      if (!db.objectStoreNames.contains('evidence_prevalence')) {
        const prev = db.createObjectStore('evidence_prevalence', { keyPath: 'id' });
        prev.createIndex('by-state', 'state', { unique: false });
        prev.createIndex('by-study', 'studyId', { unique: false });
      }
      if (!db.objectStoreNames.contains('evidence_sensitivity')) {
        const sens = db.createObjectStore('evidence_sensitivity', { keyPath: 'id' });
        sens.createIndex('by-state', 'state', { unique: false });
        sens.createIndex('by-study', 'studyId', { unique: false });
      }
      if (!db.objectStoreNames.contains('db_history')) {
        const hist = db.createObjectStore('db_history', { keyPath: 'id' });
        hist.createIndex('by-date', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => {
      cachedDb = req.result;
      resolve(cachedDb);
    };
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

function idbReq(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txGet(storeName, key) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readonly');
    return idbReq(tx.objectStore(storeName).get(key));
  });
}

function txGetAll(storeName) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readonly');
    return idbReq(tx.objectStore(storeName).getAll());
  });
}

function txPut(storeName, value, key) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    return idbReq(key !== undefined ? store.put(value, key) : store.put(value));
  });
}

function txDelete(storeName, key) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readwrite');
    return idbReq(tx.objectStore(storeName).delete(key));
  });
}

function txClear(storeName) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readwrite');
    return idbReq(tx.objectStore(storeName).clear());
  });
}

function txGetByIndex(storeName, indexName, key) {
  return openDatabase().then((db) => {
    const tx = db.transaction(storeName, 'readonly');
    return idbReq(tx.objectStore(storeName).index(indexName).getAll(key));
  });
}

export function normalizeAnimalId(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function generateCaseId() {
  return `case_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function generateCaseNumber() {
  const cases = await listAllCases();
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const todayCount = cases.filter((c) => c.caseNumber && c.caseNumber.includes(`AR-${ymd}`)).length + 1;
  return `AR-${ymd}-${String(todayCount).padStart(3, '0')}`;
}

// ---- Settings ----
export async function loadSettings() {
  try {
    const stored = await txGet('meta', 'settings');
    if (stored && typeof stored === 'object') {
      const merged = {
        ...DEFAULT_SETTINGS,
        ...stored,
        knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
      };
      // Existing installations that completed onboarding before v1.0 are locked to their stored mode
      if (merged.onboardingComplete && stored.accessModeLocked === undefined) {
        merged.accessModeLocked = true;
      }
      return merged;
    }
  } catch {
    try {
      const raw = localStorage.getItem('ar_mastitis_settings');
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings) {
  try {
    await txPut('meta', settings, 'settings');
  } catch {
    localStorage.setItem('ar_mastitis_settings', JSON.stringify(settings));
  }
}

export async function authorizedResetAccessMode(newMode) {
  if (newMode !== 'vet' && newMode !== 'farmer') {
    throw new Error('Invalid access mode.');
  }
  const current = await loadSettings();
  const updated = {
    ...current,
    mode: newMode,
    accessModeLocked: true,
    modeChangedAt: new Date().toISOString(),
  };
  await saveSettings(updated);
  await recordDbHistoryEntry(
    'access_mode_reset',
    `Access mode changed to "${newMode}" via authorized process.`,
    null
  );
  return updated;
}

// ---- Regulatory Rules ----
export async function loadRegulatoryRules() {
  try {
    const stored = await txGet('meta', 'regulatory_rules');
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
  } catch {
    // ignore
  }
  return DEFAULT_REGULATORY_RULES.map((r) => ({ ...r }));
}

export async function saveRegulatoryRules(rules) {
  await txPut('meta', rules, 'regulatory_rules');
}

export async function resetRegulatoryRulesToDefault() {
  const copy = DEFAULT_REGULATORY_RULES.map((r) => ({ ...r }));
  await saveRegulatoryRules(copy);
  return copy;
}

// ---- Admin-Editable Medicines Master Override ----
export async function loadMedicinesMaster() {
  try {
    const stored = await txGet('meta', 'medicines_master');
    if (Array.isArray(stored) && stored.length > 0) {
      setActiveMedicines(stored);
      return stored;
    }
  } catch {
    // ignore
  }
  const defaults = MEDICINES.map((m) => ({ ...m }));
  setActiveMedicines(defaults);
  return defaults;
}

export async function saveMedicinesMaster(list, reason = 'Medicines master updated') {
  const snapshot = await captureDatabaseSnapshot();
  await txPut('meta', list, 'medicines_master');
  setActiveMedicines(list);
  const settings = await loadSettings();
  const ver = bumpPatchVersion(settings.medicineDbVersion || '1.0.0');
  await saveSettings({ ...settings, medicineDbVersion: ver });
  await recordDbHistoryEntry('medicine_update', `${reason} (v${ver})`, snapshot);
  return list;
}

export async function resetMedicinesMasterToDefault() {
  const snapshot = await captureDatabaseSnapshot();
  const defaults = MEDICINES.map((m) => ({ ...m }));
  await txPut('meta', defaults, 'medicines_master');
  setActiveMedicines(defaults);
  await recordDbHistoryEntry('medicine_reset', 'Reset medicines master to built-in defaults.', snapshot);
  return defaults;
}

// ---- Clinical Rule Config (provisional, admin-editable) ----
export async function loadClinicalRuleConfig() {
  try {
    const stored = await txGet('meta', 'clinical_rule_config');
    if (stored && typeof stored === 'object' && stored.weights) {
      return {
        ...DEFAULT_CLINICAL_RULE_CONFIG,
        ...stored,
        weights: { ...DEFAULT_CLINICAL_RULE_CONFIG.weights, ...stored.weights },
      };
    }
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_CLINICAL_RULE_CONFIG,
    weights: { ...DEFAULT_CLINICAL_RULE_CONFIG.weights },
  };
}

export async function saveClinicalRuleConfig(config) {
  const snapshot = await captureDatabaseSnapshot();
  const updated = {
    ...DEFAULT_CLINICAL_RULE_CONFIG,
    ...config,
    updatedAt: new Date().toISOString(),
  };
  await txPut('meta', updated, 'clinical_rule_config');
  const settings = await loadSettings();
  await saveSettings({ ...settings, clinicalRulesVersion: updated.version || DEFAULT_CLINICAL_RULE_CONFIG.version });
  await recordDbHistoryEntry('clinical_rules_update', `Updated clinical scoring config (${updated.version}).`, snapshot);
  return updated;
}

// ---- Haryana–Punjab Evidence Database Stores ----
export async function ensureEvidenceSeeded() {
  try {
    const existingStudies = await txGetAll('evidence_studies');
    if (!existingStudies || existingStudies.length === 0) {
      for (const s of DEFAULT_STUDIES) await txPut('evidence_studies', { ...s });
    }
    const existingPrev = await txGetAll('evidence_prevalence');
    if (!existingPrev || existingPrev.length === 0) {
      for (const p of DEFAULT_PREVALENCE) await txPut('evidence_prevalence', { ...p });
    }
    const existingSens = await txGetAll('evidence_sensitivity');
    if (!existingSens || existingSens.length === 0) {
      for (const r of DEFAULT_SENSITIVITY) await txPut('evidence_sensitivity', { ...r });
    }
  } catch {
    // non-fatal when IndexedDB unavailable (e.g., node tests)
  }
}

export async function loadEvidenceDatabase() {
  try {
    await ensureEvidenceSeeded();
    const [studies, prevalence, sensitivity] = await Promise.all([
      txGetAll('evidence_studies'),
      txGetAll('evidence_prevalence'),
      txGetAll('evidence_sensitivity'),
    ]);
    return {
      studies: studies && studies.length > 0 ? studies : DEFAULT_STUDIES.map((s) => ({ ...s })),
      prevalence: prevalence && prevalence.length > 0 ? prevalence : DEFAULT_PREVALENCE.map((p) => ({ ...p })),
      sensitivity: sensitivity && sensitivity.length > 0 ? sensitivity : DEFAULT_SENSITIVITY.map((r) => ({ ...r })),
    };
  } catch {
    return {
      studies: DEFAULT_STUDIES.map((s) => ({ ...s })),
      prevalence: DEFAULT_PREVALENCE.map((p) => ({ ...p })),
      sensitivity: DEFAULT_SENSITIVITY.map((r) => ({ ...r })),
    };
  }
}

export async function saveEvidenceStudy(study) {
  const snapshot = await captureDatabaseSnapshot();
  await txPut('evidence_studies', study);
  await recordDbHistoryEntry('evidence_study_save', `Saved study ${study.studyId} (${study.state})`, snapshot);
  return study;
}

export async function deleteEvidenceStudy(studyId) {
  const snapshot = await captureDatabaseSnapshot();
  await txDelete('evidence_studies', studyId);
  await recordDbHistoryEntry('evidence_study_delete', `Deleted study ${studyId}`, snapshot);
}

export async function saveEvidencePrevalence(row) {
  const snapshot = await captureDatabaseSnapshot();
  await txPut('evidence_prevalence', row);
  await recordDbHistoryEntry('evidence_prevalence_save', `Saved prevalence row ${row.id}`, snapshot);
  return row;
}

export async function deleteEvidencePrevalence(id) {
  const snapshot = await captureDatabaseSnapshot();
  await txDelete('evidence_prevalence', id);
  await recordDbHistoryEntry('evidence_prevalence_delete', `Deleted prevalence row ${id}`, snapshot);
}

export async function saveEvidenceSensitivity(row) {
  const snapshot = await captureDatabaseSnapshot();
  await txPut('evidence_sensitivity', row);
  await recordDbHistoryEntry('evidence_sensitivity_save', `Saved sensitivity row ${row.id}`, snapshot);
  return row;
}

export async function deleteEvidenceSensitivity(id) {
  const snapshot = await captureDatabaseSnapshot();
  await txDelete('evidence_sensitivity', id);
  await recordDbHistoryEntry('evidence_sensitivity_delete', `Deleted sensitivity row ${id}`, snapshot);
}

// ---- DB Version, Changelog & Rollback Snapshots ----
function bumpPatchVersion(ver) {
  const m = String(ver || '1.0.0').match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);
  if (!m) return '1.0.1';
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}${m[4] || ''}`;
}

export async function captureDatabaseSnapshot() {
  try {
    const [medicines, regulatoryRules, clinicalRuleConfig, evidence] = await Promise.all([
      loadMedicinesMaster(),
      loadRegulatoryRules(),
      loadClinicalRuleConfig(),
      loadEvidenceDatabase(),
    ]);
    return {
      capturedAt: new Date().toISOString(),
      medicines,
      regulatoryRules,
      clinicalRuleConfig,
      evidence,
    };
  } catch {
    return null;
  }
}

export async function recordDbHistoryEntry(action, summary, snapshot = null) {
  try {
    const entry = {
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      action,
      summary,
      createdAt: new Date().toISOString(),
      snapshot: snapshot || null,
    };
    await txPut('db_history', entry);
    // Keep last 20 snapshots to avoid unbounded IndexedDB growth
    const all = (await txGetAll('db_history')).sort((a, b) =>
      String(b.createdAt).localeCompare(String(a.createdAt))
    );
    for (let i = 20; i < all.length; i++) {
      await txDelete('db_history', all[i].id);
    }
    return entry;
  } catch {
    return null;
  }
}

export async function listDbHistory() {
  try {
    const list = await txGetAll('db_history');
    return (list || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return [];
  }
}

export async function rollbackToHistorySnapshot(historyId) {
  const entry = await txGet('db_history', historyId);
  if (!entry || !entry.snapshot) {
    throw new Error('No rollback snapshot found for this history entry.');
  }
  const snap = entry.snapshot;
  const currentSnap = await captureDatabaseSnapshot();

  if (Array.isArray(snap.medicines) && snap.medicines.length > 0) {
    await txPut('meta', snap.medicines, 'medicines_master');
    setActiveMedicines(snap.medicines);
  }
  if (Array.isArray(snap.regulatoryRules) && snap.regulatoryRules.length > 0) {
    await saveRegulatoryRules(snap.regulatoryRules);
  }
  if (snap.clinicalRuleConfig) {
    await txPut('meta', snap.clinicalRuleConfig, 'clinical_rule_config');
  }
  if (snap.evidence) {
    if (Array.isArray(snap.evidence.studies)) {
      await txClear('evidence_studies');
      for (const s of snap.evidence.studies) await txPut('evidence_studies', s);
    }
    if (Array.isArray(snap.evidence.prevalence)) {
      await txClear('evidence_prevalence');
      for (const p of snap.evidence.prevalence) await txPut('evidence_prevalence', p);
    }
    if (Array.isArray(snap.evidence.sensitivity)) {
      await txClear('evidence_sensitivity');
      for (const r of snap.evidence.sensitivity) await txPut('evidence_sensitivity', r);
    }
  }
  // Animal records & cases are NEVER modified during rollback!
  await recordDbHistoryEntry(
    'rollback',
    `Rolled back knowledge/evidence/medicine DB to snapshot from ${entry.createdAt}`,
    currentSnap
  );
  return true;
}

// ---- Versioned Database Update Package (SHA-256 + optional Web Crypto ECDSA verification) ----
async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    const buf = await globalThis.crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('Web Crypto API unavailable for SHA-256 integrity verification.');
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export async function exportDatabaseUpdatePackage(notes = '') {
  const [medicines, regulatoryRules, clinicalRuleConfig, evidence, settings] = await Promise.all([
    loadMedicinesMaster(),
    loadRegulatoryRules(),
    loadClinicalRuleConfig(),
    loadEvidenceDatabase(),
    loadSettings(),
  ]);
  const payload = {
    packageType: 'ar_mastitis_pro_db_update',
    schemaVersion: 2,
    version: `2.0.${Date.now().toString().slice(-4)}`,
    exportedAt: new Date().toISOString(),
    notes,
    arWhatsAppNumber: settings.arWhatsAppNumber || '',
    medicines,
    regulatoryRules,
    clinicalRuleConfig,
    evidence,
  };
  const canonical = JSON.stringify(payload);
  const sha256 = await sha256Hex(canonical);
  return {
    payload,
    integrity: {
      algorithm: 'SHA-256',
      sha256,
    },
    // External offline signing step fills this field using AR's private ECDSA P-256 key.
    // This public web app NEVER stores or generates a private signing key.
    signature: null,
    signatureAlgorithm: 'ECDSA-P256-SHA256',
  };
}

export async function verifyUpdatePackage(pkg, publicKeyJwk = null) {
  if (!pkg || typeof pkg !== 'object' || !pkg.payload || pkg.payload.packageType !== 'ar_mastitis_pro_db_update') {
    return { valid: false, reason: 'Invalid database update package structure.' };
  }
  const canonical = JSON.stringify(pkg.payload);
  let computedHash = '';
  try {
    computedHash = await sha256Hex(canonical);
  } catch (e) {
    return { valid: false, reason: e.message || 'Hash verification failed.' };
  }
  if (!pkg.integrity || pkg.integrity.sha256 !== computedHash) {
    return { valid: false, reason: 'SHA-256 integrity checksum mismatch — package may be altered or corrupted.' };
  }
  let signatureVerified = false;
  let signatureStatus = 'unsigned';
  if (pkg.signature && publicKeyJwk && globalThis.crypto?.subtle) {
    try {
      const key = await globalThis.crypto.subtle.importKey(
        'jwk',
        publicKeyJwk,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify']
      );
      const ok = await globalThis.crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key,
        base64ToBytes(pkg.signature),
        new TextEncoder().encode(canonical)
      );
      signatureVerified = ok;
      signatureStatus = ok ? 'verified' : 'invalid_signature';
      if (!ok) {
        return { valid: false, signatureVerified: false, signatureStatus, reason: 'ECDSA public-key signature check FAILED.' };
      }
    } catch (e) {
      return { valid: false, signatureVerified: false, signatureStatus: 'verify_error', reason: `Signature verification error: ${e.message}` };
    }
  } else if (pkg.signature && !publicKeyJwk) {
    signatureStatus = 'no_public_key_configured';
  }
  return {
    valid: true,
    sha256: computedHash,
    signatureVerified,
    signatureStatus,
    version: pkg.payload.version,
    summary: {
      medicines: pkg.payload.medicines?.length || 0,
      regulatoryRules: pkg.payload.regulatoryRules?.length || 0,
      studies: pkg.payload.evidence?.studies?.length || 0,
      prevalence: pkg.payload.evidence?.prevalence?.length || 0,
      sensitivity: pkg.payload.evidence?.sensitivity?.length || 0,
    },
  };
}

export async function applyDatabaseUpdatePackage(pkg, options = {}) {
  const settings = await loadSettings();
  const check = await verifyUpdatePackage(pkg, options.publicKeyJwk || settings.updatePublicKeyJwk || null);
  if (!check.valid) {
    throw new Error(check.reason || 'Update package failed verification.');
  }
  const snapshot = await captureDatabaseSnapshot();
  const { payload } = pkg;

  // NEVER touch animals or cases stores!
  if (Array.isArray(payload.medicines) && payload.medicines.length > 0) {
    await txPut('meta', payload.medicines, 'medicines_master');
    setActiveMedicines(payload.medicines);
  }
  if (Array.isArray(payload.regulatoryRules) && payload.regulatoryRules.length > 0) {
    await saveRegulatoryRules(payload.regulatoryRules);
  }
  if (payload.clinicalRuleConfig && payload.clinicalRuleConfig.weights) {
    await txPut('meta', payload.clinicalRuleConfig, 'clinical_rule_config');
  }
  if (payload.evidence) {
    if (Array.isArray(payload.evidence.studies)) {
      await txClear('evidence_studies');
      for (const s of payload.evidence.studies) await txPut('evidence_studies', s);
    }
    if (Array.isArray(payload.evidence.prevalence)) {
      await txClear('evidence_prevalence');
      for (const p of payload.evidence.prevalence) await txPut('evidence_prevalence', p);
    }
    if (Array.isArray(payload.evidence.sensitivity)) {
      await txClear('evidence_sensitivity');
      for (const r of payload.evidence.sensitivity) await txPut('evidence_sensitivity', r);
    }
  }
  await saveSettings({
    ...settings,
    evidenceDbVersion: payload.version || settings.evidenceDbVersion,
    medicineDbVersion: payload.version || settings.medicineDbVersion,
    regulatoryDbVersion: payload.version || settings.regulatoryDbVersion,
    arWhatsAppNumber: payload.arWhatsAppNumber !== undefined ? payload.arWhatsAppNumber : settings.arWhatsAppNumber,
  });
  await recordDbHistoryEntry(
    'package_update',
    `Applied DB update package v${payload.version} (${check.signatureStatus}). Animal records untouched.`,
    snapshot
  );
  return check;
}

// ---- Animals ----
export async function listAllAnimals() {
  try {
    const list = await txGetAll('animals');
    return (list || []).sort((a, b) => String(b.lastCaseDate).localeCompare(String(a.lastCaseDate)));
  } catch {
    return [];
  }
}

export async function getAnimalById(rawId) {
  const norm = normalizeAnimalId(rawId);
  if (!norm) return undefined;
  return txGet('animals', norm);
}

// ---- Cases ----
export async function listAllCases() {
  try {
    const list = await txGetAll('cases');
    return (list || []).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  } catch {
    return [];
  }
}

export async function getCasesForAnimal(rawId) {
  const norm = normalizeAnimalId(rawId);
  const all = await listAllCases();
  return all.filter((c) => normalizeAnimalId(c.animal?.animalId) === norm);
}

export async function getCaseById(id) {
  return txGet('cases', id);
}

export async function saveCaseRecord(record) {
  const now = new Date().toISOString();
  const rawAnimalId = String(record.animal?.animalId || '').trim();
  const animalKey = rawAnimalId.length > 0
    ? normalizeAnimalId(rawAnimalId)
    : `UNNAMED-${record.caseNumber}`;

  const toSave = {
    ...record,
    animal: {
      ...record.animal,
      animalId: animalKey,
      animalName: String(record.animal?.animalName || '').trim(),
    },
    updatedAt: now,
  };

  await txPut('cases', toSave);

  // Upsert animal profile WITHOUT deleting previous episodes or creating duplicates
  // Expandable future farmer-module placeholder (NOT implemented in v1.0)
  const existingAnimal = await txGet('animals', animalKey);
  const allCasesForAnimal = await txGetByIndex('cases', 'by-animal', animalKey);
  const latestDate =
    allCasesForAnimal
      .map((c) => c.createdAt)
      .sort()
      .reverse()[0] || toSave.createdAt;

  const profile = {
    animalId: animalKey,
    animalName: toSave.animal.animalName || existingAnimal?.animalName || '',
    species: toSave.animal.species,
    breed: toSave.animal.breed || existingAnimal?.breed || '',
    lactationNumber: toSave.animal.lactationNumber ?? existingAnimal?.lactationNumber ?? null,
    calvingDate: toSave.animal.calvingDate || existingAnimal?.calvingDate || '',
    lactationStatus: toSave.animal.lactationStatus || existingAnimal?.lactationStatus || 'lactating',
    state: toSave.animal.state || existingAnimal?.state || 'Haryana',
    createdAt: existingAnimal?.createdAt || now,
    updatedAt: now,
    caseCount: allCasesForAnimal.length,
    lastCaseDate: latestDate,
    // Reserved schema extensions for future farmer module (inactive in v1.0)
    futureFarmModule: existingAnimal?.futureFarmModule || null,
  };
  await txPut('animals', profile);

  return toSave;
}

// ---- Active Examination Draft Auto-Save (IndexedDB meta store) ----
export async function saveDraftSnapshot(draft) {
  if (!draft || typeof draft !== 'object') return false;
  const payload = { ...draft, draftSavedAt: new Date().toISOString() };
  await txPut('meta', payload, 'active_draft');
  return payload.draftSavedAt;
}

export async function loadDraftSnapshot() {
  try {
    const stored = await txGet('meta', 'active_draft');
    return stored && typeof stored === 'object' ? stored : null;
  } catch {
    return null;
  }
}

export async function clearDraftSnapshot() {
  try {
    await txDelete('meta', 'active_draft');
  } catch {
    // ignore
  }
}

export async function deleteCaseRecord(caseId) {
  const target = await txGet('cases', caseId);
  if (!target) return;
  await txDelete('cases', caseId);

  const animalKey = normalizeAnimalId(target.animal?.animalId);
  const remaining = await txGetByIndex('cases', 'by-animal', animalKey);
  if (remaining.length === 0) {
    await txDelete('animals', animalKey);
  } else {
    const existing = await txGet('animals', animalKey);
    if (existing) {
      await txPut('animals', {
        ...existing,
        caseCount: remaining.length,
        lastCaseDate: remaining.map((c) => c.createdAt).sort().reverse()[0],
        updatedAt: new Date().toISOString(),
      });
    }
  }
}

export async function deleteAnimalProfile(rawId) {
  const animalKey = normalizeAnimalId(rawId);
  const linked = await txGetByIndex('cases', 'by-animal', animalKey);
  for (const c of linked) {
    await txDelete('cases', c.id);
  }
  await txDelete('animals', animalKey);
}

// ---- Backup & Restore (Normal Users) ----
export async function exportLocalBackup() {
  const [animals, cases, settings, regulatoryRules] = await Promise.all([
    listAllAnimals(),
    listAllCases(),
    loadSettings(),
    loadRegulatoryRules(),
  ]);

  const exportedAt = new Date().toISOString();
  await saveSettings({ ...settings, lastBackupAt: exportedAt });

  return {
    schemaVersion: 2,
    appName: 'AR Mastitis Pro',
    exportedAt,
    animals,
    cases,
    settings,
    regulatoryRules,
  };
}

export function validateBackupPayload(data) {
  return Boolean(
    data &&
      typeof data === 'object' &&
      data.appName === 'AR Mastitis Pro' &&
      typeof data.schemaVersion === 'number' &&
      Array.isArray(data.cases) &&
      Array.isArray(data.animals)
  );
}

export async function restoreLocalBackup(payload) {
  if (!validateBackupPayload(payload)) {
    throw new Error('Invalid backup file format.');
  }

  let animalsRestored = 0;
  let casesRestored = 0;

  for (const a of payload.animals) {
    if (a && a.animalId && a.species) {
      await txPut('animals', a);
      animalsRestored++;
    }
  }
  for (const c of payload.cases) {
    if (c && c.id && c.animal && c.diagnosis && c.treatmentPlan) {
      await txPut('cases', c);
      casesRestored++;
    }
  }
  if (Array.isArray(payload.regulatoryRules) && payload.regulatoryRules.length > 0) {
    await saveRegulatoryRules(payload.regulatoryRules);
  }
  if (payload.settings) {
    const current = await loadSettings();
    await saveSettings({
      ...current,
      ...payload.settings,
      disclaimerAccepted: current.disclaimerAccepted || Boolean(payload.settings.disclaimerAccepted),
      onboardingComplete: current.onboardingComplete || Boolean(payload.settings.onboardingComplete),
      // Do not unlock access mode via backup import!
      accessModeLocked: current.accessModeLocked || Boolean(payload.settings.accessModeLocked),
      mode: current.accessModeLocked ? current.mode : (payload.settings.mode || current.mode),
    });
  }

  return { animalsRestored, casesRestored };
}

export function downloadJsonFile(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
