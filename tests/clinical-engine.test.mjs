import test from 'node:test';
import assert from 'node:assert/strict';

import {
  comparePreliminaryAndCulture,
  evaluateClinicalGroupCompleteness,
  runDiagnosticEngine,
} from '../js/engine/diagnosticEngine.js';
import { runTreatmentEngine } from '../js/engine/treatmentEngine.js';
import { DEFAULT_REGULATORY_RULES, isMedicineEligibleForAutoRecommendation } from '../js/data/regulations.js';
import { MEDICINES, VERIFY_PRODUCT_MSG_EN, VERIFY_PRODUCT_MSG_HI } from '../js/data/medicines.js';
import { EN } from '../js/i18n/en.js';
import { HI } from '../js/i18n/hi.js';
import { validateBackupPayload, verifyUpdatePackage } from '../js/db/storage.js';
import { buildWhatsAppRegistrationUrl } from '../js/utils/whatsapp.js';

function evalCase(opts) {
  const input = {
    animal: {
      animalId: 'TEST-01',
      species: 'cow',
      lactationStatus: 'lactating',
      state: 'Haryana',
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
      status: opts.culture?.performed ? 'yes' : 'no',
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

test('4-group clinical gate: 4 symptoms from SAME group must NOT satisfy requirement', () => {
  const res = evaluateClinicalGroupCompleteness({
    duration: '',
    milkAppearance: ['clots', 'flakes', 'watery', 'yellow'],
    udderSymptoms: [],
    generalCondition: [],
    affectedQuarters: ['unknown'],
  });
  assert.equal(res.isComplete, false);
  assert.equal(res.completedCount, 1);
  assert.deepEqual(res.missingGroups, ['udder_examination', 'general_condition', 'pattern_duration_quarters']);

  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: '',
      milkAppearance: ['clots', 'flakes', 'watery', 'yellow'],
      udderSymptoms: [],
      generalCondition: [],
      affectedQuarters: ['unknown'],
    },
  });
  assert.equal(diagnosis.insufficientInfo, true);
  assert.equal(diagnosis.primaryCondition, 'insufficient_information');
  assert.equal(diagnosis.confidenceCategory, 'insufficient_evidence');
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.equal(treatmentPlan.recommendationStatus, 'insufficient_info');
});

test('Emergency override: rapid_deterioration bypasses 4-group wait and skips routine 2-drug shortlist', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: '',
      milkAppearance: [],
      udderSymptoms: [],
      generalCondition: ['rapid_deterioration'],
      affectedQuarters: [],
    },
  });
  assert.equal(diagnosis.emergencyOverride, true);
  assert.equal(diagnosis.isEmergency, true);
  assert.equal(diagnosis.severity, 'emergency');
  assert.equal(treatmentPlan.recommendationStatus, 'emergency_vet_first');
  assert.equal(treatmentPlan.recommendations.length, 0, 'Emergency override MUST NOT output routine 2-antibiotic shortlist');
  assert.equal(treatmentPlan.immAloneInadequate, true);
});

test('Case 1: Cow with mild clinical mastitis (TENTATIVE, no numeric %, exact withdrawal fallback)', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    animal: { species: 'cow', state: 'Haryana' },
    symptoms: {
      duration: 'd_4_7',
      udderSymptoms: ['reduced_milk_yield'],
      milkAppearance: ['flakes'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(diagnosis.primaryCondition, 'clinical_mastitis');
  assert.equal(diagnosis.severity, 'mild');
  assert.equal(diagnosis.resultStatus, 'TENTATIVE');
  assert.equal(diagnosis.isLabConfirmed, false);
  assert.ok(['higher_evidence', 'moderate_evidence', 'limited_evidence', 'insufficient_evidence'].includes(diagnosis.confidenceCategory));
  assert.equal(VERIFY_PRODUCT_MSG_EN, 'DATA NOT AVAILABLE — VERIFY CURRENT PRODUCT LABEL.');
  assert.ok(VERIFY_PRODUCT_MSG_HI.includes('डेटा उपलब्ध नहीं'));
  for (const r of treatmentPlan.recommendations) {
    assert.equal(r.milkWithdrawalEn, VERIFY_PRODUCT_MSG_EN);
    assert.equal(r.meatWithdrawalEn, VERIFY_PRODUCT_MSG_EN);
  }
});

test('Case 2: Haryana vs Punjab strict separation for buffalo neomycin note', () => {
  const hr = evalCase({
    animal: { species: 'buffalo', state: 'Haryana' },
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling'],
      milkAppearance: ['watery'],
      generalCondition: ['normal'],
    },
  });
  assert.ok(!hr.treatmentPlan.recommendations.some((r) => r.medicineId === 'neomycin'));
  assert.ok(hr.diagnosis.ruleExplanations.some((e) => e.ruleId === 'buffalo_haryana_context'));

  const pb = evalCase({
    animal: { species: 'buffalo', state: 'Punjab' },
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling'],
      milkAppearance: ['watery'],
      generalCondition: ['normal'],
    },
  });
  assert.equal(pb.diagnosis.state, 'Punjab');
  assert.ok(pb.diagnosis.ruleExplanations.some((e) => e.ruleId === 'punjab_regional_separation'));
  assert.ok(!pb.diagnosis.ruleExplanations.some((e) => e.ruleId === 'buffalo_haryana_context'));
  assert.ok(pb.diagnosis.regionalEvidence.studies.every((s) => s.state === 'Punjab'));
});

test('Case 3: Animal with clots and udder swelling (acute moderate)', () => {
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
  assert.equal(diagnosis.isLabConfirmed, false);
});

test('Case 4: Fever + systemic illness flags IMM inadequate', () => {
  const { diagnosis, treatmentPlan } = evalCase({
    symptoms: {
      duration: 'd_1_3',
      udderSymptoms: ['swelling', 'heat', 'pain'],
      milkAppearance: ['clots'],
      generalCondition: ['fever', 'appetite_reduced'],
    },
  });
  assert.equal(diagnosis.isSystemicIllness, true);
  assert.equal(treatmentPlan.immAloneInadequate, true);
  assert.equal(treatmentPlan.systemicSupportRequired, true);
});

test('Case 5: Suspected toxic & gangrenous mastitis trigger EMERGENCY override', () => {
  const toxic = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['swelling', 'hardness', 'pain'],
      milkAppearance: ['watery', 'brown_discolored'],
      generalCondition: ['fever', 'appetite_loss', 'dehydration', 'weakness'],
    },
  });
  assert.equal(toxic.diagnosis.primaryCondition, 'severe_toxic_mastitis');
  assert.equal(toxic.diagnosis.isEmergency, true);
  assert.equal(toxic.treatmentPlan.recommendations.length, 0);

  const gang = evalCase({
    symptoms: {
      duration: 'lt_24h',
      udderSymptoms: ['cold_discolored_skin', 'swelling'],
      milkAppearance: ['blood', 'brown_discolored'],
      generalCondition: ['weakness', 'recumbency'],
    },
  });
  assert.equal(gang.diagnosis.primaryCondition, 'gangrenous_mastitis');
  assert.equal(gang.diagnosis.isEmergency, true);
  assert.equal(gang.treatmentPlan.recommendations.length, 0);
});

test('Case 6: Chronic fibrosis only — NOT active bacterial infection', () => {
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
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.equal(treatmentPlan.recommendationStatus, 'no_antibiotic_indicated');
});

test('Case 7: Recurrent mastitis after failed prior antibiotic', () => {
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
});

test('Case 8: Culture Pending vs Lab Confirmed Staphylococcus aureus', () => {
  const pending = evalCase({
    symptoms: { duration: 'd_4_7', udderSymptoms: ['swelling'], milkAppearance: ['flakes'] },
    culture: { status: 'pending', performed: false },
  });
  assert.equal(pending.diagnosis.resultStatus, 'CULTURE PENDING');
  assert.equal(pending.diagnosis.isLabConfirmed, false);

  const lab = evalCase({
    symptoms: { duration: 'd_4_7', udderSymptoms: ['swelling'], milkAppearance: ['flakes'] },
    culture: {
      status: 'yes',
      performed: true,
      organismIdentified: 'Staphylococcus aureus',
      organismGroup: 'staphylococcus_aureus',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['gentamicin'],
      resistantAntibiotics: ['penicillin_g'],
    },
  });
  assert.equal(lab.diagnosis.resultStatus, 'LAB CONFIRMED');
  assert.equal(lab.diagnosis.isLabConfirmed, true);
  assert.equal(lab.diagnosis.confidenceCategory, 'higher_evidence');
  assert.equal(lab.diagnosis.suspectedPathogen, 'staphylococcus_aureus');
  assert.equal(lab.treatmentPlan.recommendations.length, 1);
  assert.equal(lab.treatmentPlan.recommendations[0].medicineId, 'gentamicin');
});

test('Case 9 & 10: Culture-confirmed Streptococcus uberis and E. coli', () => {
  const strep = evalCase({
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
    culture: {
      performed: true,
      organismIdentified: 'Streptococcus uberis',
      gramType: 'gram_positive',
      sensitiveAntibiotics: ['amoxicillin_cloxacillin', 'penicillin_g'],
      resistantAntibiotics: ['neomycin'],
    },
  });
  assert.equal(strep.diagnosis.suspectedPathogen, 'streptococcus_uberis');
  assert.ok(!strep.treatmentPlan.recommendations.some((r) => r.medicineId === 'neomycin'));

  // Non-emergency lab-confirmed E. coli (2 compliant choices)
  const ec = evalCase({
    symptoms: { duration: 'lt_24h', udderSymptoms: ['swelling', 'heat'], milkAppearance: ['watery'], generalCondition: ['normal'] },
    culture: {
      performed: true,
      organismIdentified: 'E. coli',
      organismGroup: 'e_coli',
      gramType: 'gram_negative',
      sensitiveAntibiotics: ['enrofloxacin', 'gentamicin'],
      resistantAntibiotics: ['penicillin_g'],
    },
  });
  assert.equal(ec.diagnosis.suspectedPathogen, 'e_coli');
  assert.equal(ec.treatmentPlan.recommendations.length, 2);

  // Watery + fever escalates to toxic emergency -> routine 2-drug shortlist suspended!
  const ecToxic = evalCase({
    symptoms: { duration: 'lt_24h', udderSymptoms: ['swelling', 'heat'], milkAppearance: ['watery'], generalCondition: ['fever'] },
    culture: {
      performed: true,
      organismIdentified: 'E. coli',
      organismGroup: 'e_coli',
      gramType: 'gram_negative',
      sensitiveAntibiotics: ['enrofloxacin', 'gentamicin'],
    },
  });
  assert.equal(ecToxic.diagnosis.isEmergency, true);
  assert.equal(ecToxic.treatmentPlan.recommendationStatus, 'emergency_vet_first');
  assert.equal(ecToxic.treatmentPlan.recommendations.length, 0);
});

test('Case 11: STRICT S.O. 3224(E) & custom active-ingredient blocking (zero leaked prohibited names)', () => {
  const { treatmentPlan } = evalCase({
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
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
  assert.equal(treatmentPlan.recommendations.length, 0);
  assert.ok(treatmentPlan.regulatoryFilteredCount >= 9);
  const recText = JSON.stringify(treatmentPlan.recommendations).toLowerCase();
  const exText = JSON.stringify(treatmentPlan.excludedMedicines).toLowerCase();
  for (const banned of ['tazobactam', 'sulbactam', 'colistin', 'chloramphenicol', 'meropenem', 'vancomycin', 'fosfomycin', 'piperacillin']) {
    assert.ok(!recText.includes(banned), `Leaked ${banned} into recommendations`);
    assert.ok(!exText.includes(banned), `Leaked ${banned} into excluded`);
  }
});

test('UNVERIFIED supplied inventory brands are NEVER auto-recommended', () => {
  const unverifiedIds = ['fortivir', 'cobactan', 'cobactan_lc_imm', 'cefquinome', 'derilan', 'derilan_imm', 'ceftizoxime', 'm_ceft', 'amastic_inj', 'moral', 'amoxirum_forte', 'dcr_5g', 'amastic_cnp', 'mamitas', 'mamiprotec', 'yelintra', 'pendistrin'];
  for (const id of unverifiedIds) {
    const med = MEDICINES.find((m) => m.id === id);
    if (med) {
      assert.equal(med.verificationStatus, 'UNVERIFIED', `${id} must be UNVERIFIED`);
      assert.equal(isMedicineEligibleForAutoRecommendation(med, DEFAULT_REGULATORY_RULES), false, `${id} must not be auto-recommended`);
    }
  }
});

test('Cefquinome & Ceftizoxime generic/brand separation, formulation separation, and required fields', async () => {
  const { isMedicineEligibleForRecommendation } = await import('../js/data/regulations.js');
  const expectedIds = ['cefquinome', 'cobactan', 'cobactan_lc_imm', 'derilan', 'derilan_imm', 'ceftizoxime', 'm_ceft'];
  for (const id of expectedIds) {
    const m = MEDICINES.find((x) => x.id === id);
    assert.ok(m, `Missing medicine entry: ${id}`);
    assert.ok(m.genericName, `${id} needs genericName`);
    assert.ok(m.brand, `${id} needs brand`);
    assert.ok('manufacturer' in m && 'strength' in m && 'formulation' in m);
    assert.ok('milkWithdrawalPeriod' in m && 'meatWithdrawalPeriod' in m);
    assert.ok('verificationSource' in m && 'lastVerifiedDate' in m);
    assert.equal(m.milkWithdrawalPeriod, null, `${id} must NOT invent milk withdrawal`);
    assert.equal(m.meatWithdrawalPeriod, null, `${id} must NOT invent meat withdrawal`);
    assert.equal(m.verificationStatus, 'UNVERIFIED');
    assert.equal(m.legalEligibility, 'not_verified');
    // Selectable in historical treatment records, NEVER auto-recommended!
    assert.equal(isMedicineEligibleForRecommendation(m, DEFAULT_REGULATORY_RULES), true, `${id} should be selectable in historical records`);
    assert.equal(isMedicineEligibleForAutoRecommendation(m, DEFAULT_REGULATORY_RULES), false, `${id} must NOT be auto-recommended`);
  }
  // Separate formulations verified
  const cobInj = MEDICINES.find((x) => x.id === 'cobactan');
  const cobImm = MEDICINES.find((x) => x.id === 'cobactan_lc_imm');
  const derInj = MEDICINES.find((x) => x.id === 'derilan');
  const derImm = MEDICINES.find((x) => x.id === 'derilan_imm');
  assert.deepEqual(cobInj.routes, ['injectable']);
  assert.deepEqual(cobImm.routes, ['intramammary']);
  assert.deepEqual(derInj.routes, ['injectable']);
  assert.deepEqual(derImm.routes, ['intramammary']);
  assert.notEqual(cobInj.strength, derInj.strength);
  // Ceftizoxime distinct from Cefotaxime
  const cz = MEDICINES.find((x) => x.id === 'ceftizoxime');
  const mc = MEDICINES.find((x) => x.id === 'm_ceft');
  assert.equal(cz.genericName, 'Ceftizoxime');
  assert.equal(mc.genericName, 'Ceftizoxime');
  assert.ok(!cz.activeIngredients.join(' ').toLowerCase().includes('cefotaxime'));
  assert.ok(!mc.activeIngredients.join(' ').toLowerCase().includes('cefotaxime'));
});

test('Case 12 & 14: No bacterial growth, yeast/fungi, and subclinical mastitis return ZERO antibiotics', () => {
  const ng = evalCase({
    symptoms: { duration: 'd_4_7', udderSymptoms: ['swelling'], milkAppearance: ['watery'] },
    culture: { performed: true, noGrowth: true, gramType: 'no_growth' },
  });
  assert.equal(ng.diagnosis.noBacterialGrowth, true);
  assert.equal(ng.treatmentPlan.recommendations.length, 0);

  const fungal = evalCase({
    symptoms: { duration: 'd_4_7', udderSymptoms: ['swelling'], milkAppearance: ['watery'] },
    culture: { performed: true, organismIdentified: 'Candida albicans', organismGroup: 'yeast_fungi', gramType: 'fungal', sensitiveAntibiotics: ['gentamicin'] },
  });
  assert.equal(fungal.treatmentPlan.recommendations.length, 0);

  const sub = evalCase({
    symptoms: { duration: 'gt_7d', udderSymptoms: ['reduced_milk_yield'], milkAppearance: ['normal'], generalCondition: ['normal'] },
  });
  assert.equal(sub.diagnosis.primaryCondition, 'subclinical_mastitis');
  assert.equal(sub.diagnosis.requiresCMTOrSCC, true);
  assert.equal(sub.treatmentPlan.recommendations.length, 0);
});

test('Culture update comparison preserves original and flags resistant mismatch', () => {
  const prelim = evalCase({
    animal: { species: 'cow', state: 'Haryana' },
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
  });
  const culture = {
    status: 'yes',
    performed: true,
    organismIdentified: 'E. coli',
    organismGroup: 'e_coli',
    gramType: 'gram_negative',
    sensitiveAntibiotics: ['enrofloxacin'],
    resistantAntibiotics: prelim.treatmentPlan.recommendations.map((r) => r.medicineId),
  };
  const revised = evalCase({
    animal: { species: 'cow', state: 'Haryana' },
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
    culture,
  });
  const cmp = comparePreliminaryAndCulture(prelim.diagnosis, prelim.treatmentPlan, revised.diagnosis, revised.treatmentPlan, culture);
  assert.equal(prelim.diagnosis.resultStatus, 'TENTATIVE');
  assert.equal(revised.diagnosis.resultStatus, 'LAB CONFIRMED');
  assert.equal(cmp.hasMismatch, prelim.treatmentPlan.recommendations.length > 0);
});

test('Safety: Prednisolone is NEVER treated as an antibiotic', () => {
  const { treatmentPlan } = evalCase({
    symptoms: { duration: 'd_1_3', udderSymptoms: ['swelling'], milkAppearance: ['clots'] },
    culture: { performed: true, organismGroup: 'staphylococcus_aureus', gramType: 'gram_positive', sensitiveAntibiotics: ['prednisolone'] },
  });
  assert.ok(!treatmentPlan.recommendations.some((r) => r.medicineId === 'prednisolone'));
  assert.ok(treatmentPlan.excludedMedicines.some((e) => e.medicineId === 'prednisolone'));
});

test('i18n: English & Hindi translation key parity', () => {
  const enKeys = Object.keys(EN).sort();
  const hiKeys = Object.keys(HI).sort();
  assert.deepEqual(hiKeys, enKeys);
  assert.equal(HI.disclaimerPoints.length, EN.disclaimerPoints.length);
  assert.ok(EN.masterDisclaimerText.includes('clinical decision-support'));
  assert.ok(HI.masterDisclaimerText.includes('निर्णय-सहायता'));
});

test('Backup validation & SHA-256 update package verification reject tampered payloads', async () => {
  assert.equal(validateBackupPayload({ foo: 'bar' }), false);
  assert.equal(validateBackupPayload({ appName: 'AR Mastitis Pro', schemaVersion: 2, animals: [], cases: [] }), true);

  const payload = { packageType: 'ar_mastitis_pro_db_update', version: '2.0.1', medicines: [], regulatoryRules: [], evidence: { studies: [] } };
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)));
  const sha256 = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');

  const validCheck = await verifyUpdatePackage({ payload, integrity: { algorithm: 'SHA-256', sha256 }, signature: null });
  assert.equal(validCheck.valid, true);
  assert.equal(validCheck.signatureStatus, 'unsigned');

  const tamperedCheck = await verifyUpdatePackage({
    payload: { ...payload, version: '9.9.9' },
    integrity: { algorithm: 'SHA-256', sha256 },
    signature: null,
  });
  assert.equal(tamperedCheck.valid, false);
});

test('Voluntary WhatsApp registration: refuses unconfigured number', () => {
  assert.equal(buildWhatsAppRegistrationUrl('', { name: 'Dr. Sharma', role: 'vet', mobile: '9999999999' }), null);
  const url = buildWhatsAppRegistrationUrl('919876543210', { name: 'Dr. Sharma', role: 'vet', mobile: '9876543210', district: 'Hisar', marketingConsent: false });
  assert.ok(url && url.startsWith('https://wa.me/919876543210?text='));
});
