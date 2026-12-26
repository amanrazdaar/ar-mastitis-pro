import test from 'node:test';
import assert from 'node:assert/strict';

import { runDiagnosticEngine } from '../js/engine/diagnosticEngine.js';
import { runTreatmentEngine } from '../js/engine/treatmentEngine.js';
import { DEFAULT_REGULATORY_RULES } from '../js/data/regulations.js';
import { VERIFY_PRODUCT_MSG_EN } from '../js/data/medicines.js';
import { EN } from '../js/i18n/en.js';
import { HI } from '../js/i18n/hi.js';
import { validateBackupPayload } from '../js/db/storage.js';
import { buildWhatsAppRegistrationUrl } from '../js/utils/whatsapp.js';

function evalCase(opts) {
  const input = {
    animal: {
      animalId: 'TEST-01',
      species: 'cow',
      lactationStatus: 'lactating',
      ...(opts.animal || {}),
    },
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: [],
      milkAppearance: [],
      generalCondition: ['normal'],
      affectedQuarters: ['front_left'],
      milkPhoto1: null,
      milkPhoto2: null,
      ...(opts.symptoms || {}),
    },
    hadPreviousAntibiotics: Boolean(opts.hadPreviousAntibiotics),
    previousAntibiotics: opts.previousAntibiotics || [],
    culture: {
      performed: false,
      noGrowth: false,
      organismIdentified: '',
      organismGroup: 'unknown',
      gramType: 'other',
      sensitiveAntibiotics: [],
      resistantAntibiotics: [],
      intermediateAntibiotics: [],
      ...(opts.culture || {}),
    },
    regulatoryRules: opts.regulatoryRules || DEFAULT_REGULATORY_RULES,
  };
  const diagnosis = runDiagnosticEngine(input);
  const treatmentPlan = runTreatmentEngine({ ...input, diagnosis });
  return { diagnosis, treatmentPlan };
}

test('Case 1: Cow with mild clinical mastitis', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    animal: { species: 'cow' },
    symptoms: {
      duration: 'd_4_7',
      udderSymptoms: ['reduced_milk_yield'],
      milkAppearance: ['flakes'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'clinical_mastitis');
  assert.equal(diagnosis.severity, 'mild');
  assert.equal(diagnosis.isLabConfirmed, false);
  assert.equal(diagnosis.isEmergency, false);
  assert.ok(treatmentPlan.recommendations.every((r) => r.doseAndDurationEn === VERIFY_PRODUCT_MSG_EN));
});

test('Case 2: Buffalo with abnormal watery milk (neomycin NOT pushed empirically)', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    animal: { species: 'buffalo' },
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling'],
      milkAppearance: ['watery'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.isActiveInfection, true);
  assert.ok(['e_coli', 'klebsiella', 'other_coliforms'].includes(diagnosis.suspectedPathogen));
  assert.equal(diagnosis.isLabConfirmed, false);
  assert.ok(
    !treatmentPlan.recommendations.some((r) => r.medicineId === 'neomycin' || r.medicineId === 'neomycin_prednisolone_combo'),
    'Must NOT recommend neomycin empirically in Haryana buffaloes (76.36% resistance)'
  );
  assert.ok(diagnosis.ruleExplanations.some((e) => e.ruleId === 'buffalo_haryana_context'));
});

test('Case 3: Animal with clots and udder swelling (acute/clinical moderate)', () => {
  const { diagnosis } = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['swelling', 'heat', 'pain'],
      milkAppearance: ['clots'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'acute_mastitis');
  assert.equal(diagnosis.severity, 'moderate');
  assert.equal(diagnosis.isSystemicIllness, false);
  assert.equal(diagnosis.isLabConfirmed, false);
});

test('Case 4: Animal with fever and systemic illness', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling', 'heat', 'pain'],
      milkAppearance: ['clots'],
      generalCondition: ['fever', 'appetite_reduced'],
    },
  });
  assert.equal(diagnosis.isSystemicIllness, true);
  assert.ok(['severe', 'emergency'].includes(diagnosis.severity));
  assert.equal(treatmentPlan.immAloneInadequate, true);
  assert.equal(treatmentPlan.systemicSupportRequired, true);
});

test('Case 5: Suspected severe toxic mastitis (EMERGENCY)', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['swelling', 'hardness', 'pain'],
      milkAppearance: ['watery', 'brown_discolored'],
      generalCondition: ['fever', 'appetite_loss', 'dehydration', 'weakness'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'severe_toxic_mastitis');
  assert.equal(diagnosis.severity, 'emergency');
  assert.equal(diagnosis.isEmergency, true);
  assert.equal(treatmentPlan.immAloneInadequate, true);
  assert.ok(treatmentPlan.emergencyWarningsEn.length >= 2);
});

test('Case 5b: Suspected gangrenous mastitis (cold/discolored skin)', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['cold_discolored_skin', 'swelling'],
      milkAppearance: ['blood', 'brown_discolored'],
      generalCondition: ['weakness', 'recumbency'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'gangrenous_mastitis');
  assert.equal(diagnosis.severity, 'emergency');
  assert.equal(diagnosis.isEmergency, true);
  assert.equal(treatmentPlan.immAloneInadequate, true);
});

test('Case 6: Chronic mastitis with fibrosis ONLY (NOT confused with active bacterial infection)', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'gt_7d',
      udderSymptoms: ['fibrosis', 'shrunken_quarter', 'reduced_milk_yield'],
      milkAppearance: ['normal'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'fibrosis_chronic_damage');
  assert.equal(diagnosis.isActiveInfection, false);
  assert.equal(diagnosis.isChronicTissueDamage, true);
  assert.equal(diagnosis.requiresCMTOrSCC, true);
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.equal(treatmentPlan.recommendationStatus, 'no_antibiotic_indicated');
});

test('Case 7: Recurrent mastitis after failed antibiotic treatment', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'recurrent_chronic',
      udderSymptoms: ['swelling', 'hardness'],
      milkAppearance: ['clots', 'flakes'],
      generalCondition: ['normal'],
    },
    hadPreviousAntibiotics: true,
    previousAntibiotics: [
      { id: '1', medicineId: 'gentamicin', route: 'intramammary', durationDays: 3, outcome: 'no_improvement' },
    ],
  });
  assert.equal(diagnosis.primaryCondition, 'recurrent_mastitis');
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'gentamicin'));
  assert.ok(treatmentPlan.excludedMedicines.some((e) => e.medicineId === 'gentamicin' && e.reason === 'failed_prior_treatment'));
});

test('Case 8: Culture-confirmed Staphylococcus infection', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_4_7',
      udderSymptoms: ['swelling'],
      milkAppearance: ['flakes'],
    },
    culture: {
      performed: true,
      organismIdentified: 'Staphylococcus aureus',
      organismGroup: 'staphylococcus',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['gentamicin'],
      resistantAntibiotics: ['penicillin_g'],
    },
  });
  assert.equal(diagnosis.isLabConfirmed, true);
  assert.equal(diagnosis.evidenceLevel, 'confirmed_lab');
  assert.equal(diagnosis.suspectedPathogen, 'staphylococcus');
  assert.equal(treatmentPlan.recommendations.length, 1, 'Should NOT force 2 options when only 1 sensitive match exists');
  assert.equal(treatmentPlan.recommendations[0].medicineId, 'gentamicin');
  assert.equal(treatmentPlan.recommendations[0].cultureSensitivityMatch, 'sensitive');
  assert.ok(treatmentPlan.excludedMedicines.some((e) => e.medicineId === 'penicillin_g' && e.reason === 'resistant'));
});

test('Case 9: Culture-confirmed Streptococcus infection', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling', 'heat'],
      milkAppearance: ['clots'],
    },
    culture: {
      performed: true,
      organismIdentified: 'Streptococcus agalactiae',
      organismGroup: 'streptococcus',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['amoxicillin_cloxacillin', 'penicillin_g'],
      resistantAntibiotics: ['neomycin'],
    },
  });
  assert.equal(diagnosis.isLabConfirmed, true);
  assert.equal(diagnosis.suspectedPathogen, 'streptococcus');
  assert.ok(treatmentPlan.recommendations.length >= 1);
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'neomycin'));
});

test('Case 10: Gram-negative E. coli infection', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['swelling', 'pain', 'heat'],
      milkAppearance: ['watery'],
      generalCondition: ['fever'],
    },
    culture: {
      performed: true,
      organismIdentified: 'E. coli',
      organismGroup: 'e_coli',
      gramType: 'gram_negative',
      sensitiveAntibiotics: ['enrofloxacin', 'gentamicin'],
      resistantAntibiotics: ['penicillin_g', 'amoxicillin_cloxacillin'],
    },
  });
  assert.equal(diagnosis.isLabConfirmed, true);
  assert.equal(diagnosis.suspectedPathogen, 'e_coli');
  assert.equal(treatmentPlan.recommendations.length, 2);
  assert.ok(treatmentPlan.recommendations.every((r) => ['enrofloxacin', 'gentamicin'].includes(r.medicineId)));
});

test('Case 11: Culture showing resistance + combination blocking + STRICT S.O. 3224(E) hiding (no prohibited names in recommendation/excluded UI)', () => {
  const { treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling'],
      milkAppearance: ['clots'],
    },
    culture: {
      performed: true,
      organismGroup: 'e_coli',
      gramType: 'gram_negative',
      sensitiveAntibiotics: [
        'ceftriaxone_tazobactam',
        'cefoperazone_sulbactam',
        'colistin',
        'chloramphenicol',
        'meropenem',
        'vancomycin',
        'fosfomycin',
        'custom:Piperacillin',
        'custom:BrandX (tazobactam)',
        'custom:SafeBrand (sulbactam)',
      ],
      resistantAntibiotics: ['neomycin', 'gentamicin'],
    },
  });
  assert.equal(treatmentPlan.recommendations.length, 0, 'ZERO prohibited or resistant drugs may ever be recommended!');
  assert.ok(treatmentPlan.regulatoryFilteredCount >= 9, 'All prohibited built-in & custom active-ingredient entries must be caught and counted');
  // STRICT: Prohibited medicine names must NOT appear in excludedMedicines or recommendation cards!
  assert.equal(treatmentPlan.excludedMedicines.filter((e) => e.reason === 'prohibited_regulatory').length, 0);
  const recText = JSON.stringify(treatmentPlan.recommendations).toLowerCase();
  const exText = JSON.stringify(treatmentPlan.excludedMedicines).toLowerCase();
  for (const banned of ['tazobactam', 'sulbactam', 'colistin', 'chloramphenicol', 'meropenem', 'vancomycin', 'fosfomycin', 'piperacillin']) {
    assert.ok(!recText.includes(banned), `Prohibited name ${banned} leaked into recommendations`);
    assert.ok(!exText.includes(banned), `Prohibited name ${banned} leaked into excluded list`);
  }
  assert.ok(treatmentPlan.whyNotTwoChoicesEn && treatmentPlan.whyNotTwoChoicesEn.length > 10);
  assert.ok(treatmentPlan.whyNotTwoChoicesHi && treatmentPlan.whyNotTwoChoicesHi.length > 10);
});

test('Case 12: No bacterial growth on culture', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_4_7',
      udderSymptoms: ['swelling'],
      milkAppearance: ['watery'],
    },
    culture: {
      performed: true,
      noGrowth: true,
      gramType: 'no_growth',
    },
  });
  assert.equal(diagnosis.noBacterialGrowth, true);
  assert.equal(diagnosis.isLabConfirmed, false);
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.equal(treatmentPlan.recommendationStatus, 'insufficient_evidence');
});

test('Case 13: Multiple affected quarters', () => {
  const { diagnosis } = evalCase({
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling', 'heat'],
      milkAppearance: ['flakes'],
      affectedQuarters: ['front_left', 'rear_right'],
    },
  });
  assert.ok(diagnosis.ruleExplanations.some((e) => e.ruleId === 'multiple_quarters'));
  assert.ok(diagnosis.recommendedInvestigations.includes('inv_milking_hygiene_audit'));
});

test('Case 14: Subclinical mastitis requiring CMT / SCC testing', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'gt_7d',
      udderSymptoms: ['reduced_milk_yield'],
      milkAppearance: ['normal'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'subclinical_mastitis');
  assert.equal(diagnosis.requiresCMTOrSCC, true);
  assert.equal(diagnosis.isLabConfirmed, false);
  assert.ok(diagnosis.recommendedInvestigations.includes('inv_cmt_scc'));
  assert.equal(treatmentPlan.recommendations.length, 0);
});

test('Case 15: Previous treatment with partial improvement', () => {
  const { diagnosis } = evalCase({
    symptoms: {
      duration: 'recurrent_chronic',
      udderSymptoms: ['hardness', 'swelling'],
      milkAppearance: ['flakes'],
    },
    hadPreviousAntibiotics: true,
    previousAntibiotics: [
      { id: '1', medicineId: 'amoxicillin_cloxacillin', route: 'intramammary', durationDays: 3, outcome: 'partially_improved' },
    ],
  });
  assert.equal(diagnosis.primaryCondition, 'recurrent_mastitis');
  assert.ok(diagnosis.recommendedInvestigations.includes('inv_milk_culture_ast'));
});

test('Safety: Prednisolone is NEVER treated as an antibiotic', () => {
  const { treatmentPlan } = evalCase({
    culture: {
      performed: true,
      organismGroup: 'staphylococcus',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['prednisolone'],
    },
  });
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'prednisolone'));
  assert.ok(treatmentPlan.excludedMedicines.some((e) => e.medicineId === 'prednisolone' && e.reason === 'non_antibiotic_alone'));
});

test('Safety: Fungal / Candida mastitis does NOT recommend antibacterial antibiotics', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    culture: {
      performed: true,
      organismIdentified: 'Candida albicans',
      organismGroup: 'fungal_yeast',
      gramType: 'fungal',
      sensitiveAntibiotics: ['gentamicin'],
    },
  });
  assert.equal(diagnosis.isLabConfirmed, true);
  assert.equal(diagnosis.suspectedPathogen, 'fungal_yeast');
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.equal(treatmentPlan.recommendationStatus, 'no_antibiotic_indicated');
});

test('i18n: English & Hindi translation key parity', () => {
  const enKeys = Object.keys(EN).sort();
  const hiKeys = Object.keys(HI).sort();
  assert.deepEqual(hiKeys, enKeys, 'Hindi and English dictionaries must have identical keys');
  assert.equal(HI.disclaimerPoints.length, EN.disclaimerPoints.length);
});

test('Voluntary WhatsApp registration: refuses empty/unconfigured number', () => {
  assert.equal(buildWhatsAppRegistrationUrl('', { name: 'Dr. Sharma', role: 'vet', mobile: '9999999999' }), null);
  const url = buildWhatsAppRegistrationUrl('919876543210', {
    name: 'Dr. Sharma',
    role: 'vet',
    mobile: '9876543210',
    district: 'Hisar',
    marketingConsent: false,
  });
  assert.ok(url && url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(url.includes('Dr.%20Sharma'));
  assert.ok(url.includes('Hisar'));
});

test('Backup validation rejects invalid payloads', () => {
  assert.equal(validateBackupPayload({ foo: 'bar' }), false);
  assert.equal(
    validateBackupPayload({
      appName: 'AR Mastitis Pro',
      schemaVersion: 1,
      animals: [],
      cases: [],
    }),
    true
  );
});

test('Categories & Non-Antibiotics: 5 categories populated; NSAIDs and steroids never treated as antibiotics', async () => {
  const { MEDICINE_CATEGORIES, MEDICINES, getMedicinesByCategory } = await import('../js/data/medicines.js');
  const { isMedicineEligibleForRecommendation, recheckDatabaseCompliance } = await import('../js/data/regulations.js');

  assert.deepEqual(MEDICINE_CATEGORIES, [
    'injectable_antibiotics',
    'intramammary_infusions',
    'anti_inflammatory',
    'steroids',
    'other_custom',
  ]);
  const eligible = MEDICINES.filter((m) => isMedicineEligibleForRecommendation(m, DEFAULT_REGULATORY_RULES));
  assert.ok(getMedicinesByCategory('injectable_antibiotics', eligible).length >= 5);
  assert.ok(getMedicinesByCategory('intramammary_infusions', eligible).length >= 5);
  assert.ok(getMedicinesByCategory('anti_inflammatory', eligible).every((m) => !m.isAntibiotic));
  assert.ok(getMedicinesByCategory('steroids', eligible).every((m) => !m.isAntibiotic));

  // Verify dynamic compliance recheck responds when a custom rule is added
  const customRules = [
    ...DEFAULT_REGULATORY_RULES,
    {
      id: 'temp_test_ban',
      orderReference: 'Test Amendment',
      scope: 'milch_animals_prohibited',
      substanceOrClass: 'Oxytetracycline test ban',
      matchMedicineIds: ['oxytetracycline'],
      matchKeywords: ['oxytetracycline'],
      active: true,
    },
  ];
  const audit = recheckDatabaseCompliance(MEDICINES, customRules);
  assert.ok(audit.restrictedIds.has('oxytetracycline'));
  assert.ok(!audit.eligibleIds.has('oxytetracycline'));
});

test('Prior treatment duration (<3 days) and outcome reflected in diagnostic reasoning', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
    hadPreviousAntibiotics: true,
    previousAntibiotics: [
      { id: '1', medicineId: 'gentamicin', route: 'intramammary', durationDays: 2, outcome: 'no_improvement', treatmentDate: '2026-12-20' },
      { id: '2', medicineId: 'meloxicam', route: 'injectable', durationDays: 2, outcome: 'partially_improved' },
    ],
  });
  const note = diagnosis.ruleExplanations.find((e) => e.ruleId === 'prior_treatment_history_considered');
  assert.ok(note, 'Diagnostic engine must explain prior treatment history considered');
  assert.ok(note.textEn.includes('<3 days'), 'Short duration <3 days should be flagged');
  assert.ok(note.textEn.includes('1 partially improved'));
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'gentamicin'));
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'meloxicam'));
});

test('Why fewer than 2 choices explained when only 1 sensitive match exists', () => {
  const { treatmentPlan } = evalCase({
    culture: {
      performed: true,
      organismGroup: 'staphylococcus',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['gentamicin'],
    },
  });
  assert.equal(treatmentPlan.recommendations.length, 1);
  assert.ok(treatmentPlan.whyNotTwoChoicesEn && treatmentPlan.whyNotTwoChoicesEn.includes('Only one'));
  assert.ok(treatmentPlan.whyNotTwoChoicesHi && treatmentPlan.whyNotTwoChoicesHi.length > 10);
});

