import { DEFAULT_REGULATORY_RULES } from '../data/regulations.js';
import { KNOWLEDGE_BASE_VERSION } from '../data/researchSources.js';

const DB_NAME = 'ar_mastitis_pro_db';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS = {
  language: 'en',
  mode: 'vet',
  disclaimerAccepted: false,
  disclaimerAcceptedAt: null,
  onboardingComplete: false,
  arWhatsAppNumber: '', // Admin-configured ONLY — never invented!
  knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
  lastBackupAt: null,
  registration: null,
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
      return {
        ...DEFAULT_SETTINGS,
        ...stored,
        knowledgeBaseVersion: KNOWLEDGE_BASE_VERSION,
      };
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
    },
    updatedAt: now,
  };

  await txPut('cases', toSave);

  // Upsert animal profile WITHOUT deleting previous episodes
  const existingAnimal = await txGet('animals', animalKey);
  const allCasesForAnimal = await txGetByIndex('cases', 'by-animal', animalKey);
  const latestDate =
    allCasesForAnimal
      .map((c) => c.createdAt)
      .sort()
      .reverse()[0] || toSave.createdAt;

  const profile = {
    animalId: animalKey,
    species: toSave.animal.species,
    breed: toSave.animal.breed || existingAnimal?.breed || '',
    lactationNumber: toSave.animal.lactationNumber ?? existingAnimal?.lactationNumber ?? null,
    calvingDate: toSave.animal.calvingDate || existingAnimal?.calvingDate || '',
    lactationStatus: toSave.animal.lactationStatus || existingAnimal?.lactationStatus || 'lactating',
    createdAt: existingAnimal?.createdAt || now,
    updatedAt: now,
    caseCount: allCasesForAnimal.length,
    lastCaseDate: latestDate,
  };
  await txPut('animals', profile);

  return toSave;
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

// ---- Backup & Restore ----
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
    schemaVersion: 1,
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
