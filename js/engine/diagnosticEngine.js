import { getMedicineById } from '../data/medicines.js';
import {
  DEFAULT_STUDIES,
  DEFAULT_PREVALENCE,
  DEFAULT_SENSITIVITY,
  getRegionalSummaryForCase,
} from '../data/evidenceDb.js';

export const PATHOGEN_GROUP_IDS = [
  'staphylococcus_aureus',
  'cns_staphylococcus',
  'streptococcus_agalactiae',
  'streptococcus_dysgalactiae',
  'streptococcus_uberis',
  'e_coli',
  'klebsiella',
  'other_coliforms',
  'mycoplasma',
  'trueperella_other',
  'yeast_fungi',
  'mixed_infection',
  'unknown',
];

const DEFAULT_WEIGHTS = {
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
};

export function normalizeCultureStatus(culture) {
  if (!culture) return 'no';
  if (culture.status === 'pending' || culture.pending) return 'pending';
  if (culture.status === 'yes' || culture.performed) return 'yes';
  return 'no';
}

function inferPathogenFromLab(culture) {
  const status = normalizeCultureStatus(culture);
  if (status !== 'yes') {
    return { group: 'unknown', confirmed: false, noGrowth: false, status };
  }
  if (culture.noGrowth || culture.gramType === 'no_growth') {
    return { group: 'unknown', confirmed: false, noGrowth: true, status: 'yes' };
  }
  if (culture.gramType === 'mixed') {
    return { group: 'mixed_infection', confirmed: true, noGrowth: false, status: 'yes' };
  }
  const mapLegacy = {
    staphylococcus: 'staphylococcus_aureus',
    streptococcus: 'streptococcus_agalactiae',
    fungal_yeast: 'yeast_fungi',
  };
  if (culture.organismGroup && culture.organismGroup !== 'unknown') {
    const mapped = mapLegacy[culture.organismGroup] || culture.organismGroup;
    return { group: mapped, confirmed: true, noGrowth: false, status: 'yes' };
  }
  const text = String(culture.organismIdentified || '').toLowerCase();
  if (text.includes('mixed') || text.includes('polymicrobial')) {
    return { group: 'mixed_infection', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('cns') || text.includes('coagulase-negative') || text.includes('epidermidis') || text.includes('chromogenes')) {
    return { group: 'cns_staphylococcus', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('staph')) {
    return { group: 'staphylococcus_aureus', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('dysgalactiae')) {
    return { group: 'streptococcus_dysgalactiae', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('uberis')) {
    return { group: 'streptococcus_uberis', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('agalactiae') || text.includes('strep')) {
    return { group: 'streptococcus_agalactiae', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('e. coli') || text.includes('e.coli') || text.includes('escherichia')) {
    return { group: 'e_coli', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('kleb')) {
    return { group: 'klebsiella', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('coliform') || text.includes('enterobacter') || text.includes('citrobacter')) {
    return { group: 'other_coliforms', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('mycoplasma')) {
    return { group: 'mycoplasma', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('trueperella') || text.includes('arcanobacterium') || text.includes('corynebacterium')) {
    return { group: 'trueperella_other', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (text.includes('candida') || text.includes('yeast') || text.includes('fung') || text.includes('asperg')) {
    return { group: 'yeast_fungi', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (culture.gramType === 'fungal') {
    return { group: 'yeast_fungi', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (culture.gramType === 'gram_negative') {
    return { group: 'other_coliforms', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (culture.gramType === 'gram_positive') {
    return { group: 'staphylococcus_aureus', confirmed: true, noGrowth: false, status: 'yes' };
  }
  if (culture.organismIdentified && culture.organismIdentified.trim().length > 0) {
    return { group: 'unknown', confirmed: true, noGrowth: false, status: 'yes' };
  }
  return { group: 'unknown', confirmed: false, noGrowth: false, status: 'yes' };
}

/**
 * Checks whether four INDEPENDENT clinical groups have information provided.
 * Four random symptoms from the same group MUST NOT satisfy this requirement.
 */
export function evaluateClinicalGroupCompleteness(symptoms = {}) {
  const milk = Array.isArray(symptoms.milkAppearance) ? symptoms.milkAppearance : [];
  const udder = Array.isArray(symptoms.udderSymptoms) ? symptoms.udderSymptoms : [];
  const general = Array.isArray(symptoms.generalCondition) ? symptoms.generalCondition : [];
  const quarters = Array.isArray(symptoms.affectedQuarters) ? symptoms.affectedQuarters : [];
  const hasKnownQuarter = quarters.some((q) => q && q !== 'unknown');
  const hasDuration = Boolean(symptoms.duration && String(symptoms.duration).trim().length > 0);

  const hasMilk = milk.length > 0;
  const hasUdder = udder.length > 0;
  const hasGeneral = general.length > 0;
  const hasPattern = hasDuration || hasKnownQuarter;

  const missingGroups = [];
  if (!hasMilk) missingGroups.push('milk_appearance');
  if (!hasUdder) missingGroups.push('udder_examination');
  if (!hasGeneral) missingGroups.push('general_condition');
  if (!hasPattern) missingGroups.push('pattern_duration_quarters');

  return {
    milk_appearance: hasMilk,
    udder_examination: hasUdder,
    general_condition: hasGeneral,
    pattern_duration_quarters: hasPattern,
    completedCount: 4 - missingGroups.length,
    isComplete: missingGroups.length === 0,
    missingGroups,
  };
}

export function runDiagnosticEngine(input) {
  const animal = input.animal || { species: 'cow', state: 'Haryana' };
  const stateName = animal.state === 'Punjab' ? 'Punjab' : 'Haryana';
  const symptoms = input.symptoms || {};
  const hadPreviousAntibiotics = Boolean(input.hadPreviousAntibiotics);
  const previousAntibiotics = Array.isArray(input.previousAntibiotics) ? input.previousAntibiotics : [];
  const culture = input.culture || { performed: false, status: 'no' };
  const evidenceDb = input.evidenceDb || {
    studies: DEFAULT_STUDIES,
    prevalence: DEFAULT_PREVALENCE,
    sensitivity: DEFAULT_SENSITIVITY,
  };
  const weights = {
    ...DEFAULT_WEIGHTS,
    ...(input.clinicalRuleConfig?.weights || {}),
  };
  const ruleConfigVersion = input.clinicalRuleConfig?.version || '1.0.0-provisional';

  const udder = new Set(symptoms.udderSymptoms || []);
  const milk = new Set(symptoms.milkAppearance || []);
  const general = new Set(symptoms.generalCondition || []);
  const quarters = new Set(symptoms.affectedQuarters || []);

  const explanations = [];
  const sourceIds = new Set(['msd_cattle', 'msd_overview', 'india_svtg']);
  const investigations = new Set();

  // Compute regional context STRICTLY separated by State (Haryana vs Punjab) & Species
  const regionalEvidence = getRegionalSummaryForCase(
    stateName,
    animal.species === 'buffalo' ? 'buffalo' : 'cow',
    evidenceDb.studies,
    evidenceDb.prevalence,
    evidenceDb.sensitivity
  );

  // ---- Symptom extraction ----
  const abnormalMilkList = [
    'clots', 'flakes', 'watery', 'yellow', 'blood',
    'pus_like', 'brown_discolored', 'thin_serous', 'other',
  ];
  const hasAbnormalMilk = abnormalMilkList.some((m) => milk.has(m));
  const hasSevereMilk =
    milk.has('blood') ||
    milk.has('brown_discolored') ||
    milk.has('pus_like') ||
    milk.has('thin_serous') ||
    milk.has('watery');

  const hasAcuteLocalInflammation =
    udder.has('swelling') || udder.has('heat') || udder.has('pain') || udder.has('redness');
  const hasHardness = udder.has('hardness');
  const hasFibrosis = udder.has('fibrosis') || udder.has('shrunken_quarter');
  const hasColdDiscoloredSkin = udder.has('cold_discolored_skin');
  const hasReducedYield = udder.has('reduced_milk_yield');

  const hasFever = general.has('fever');
  const hasAppetiteReduced = general.has('appetite_reduced');
  const hasAppetiteLoss = general.has('appetite_loss');
  const hasWeakness = general.has('weakness');
  const hasDehydration = general.has('dehydration');
  const hasRecumbency = general.has('recumbency');
  const hasRapidDeterioration = general.has('rapid_deterioration');

  const isSystemicIllness =
    hasFever ||
    hasAppetiteReduced ||
    hasAppetiteLoss ||
    hasWeakness ||
    hasDehydration ||
    hasRecumbency ||
    hasRapidDeterioration;

  const hasSevereSystemic =
    hasRecumbency ||
    hasDehydration ||
    hasRapidDeterioration ||
    (hasWeakness && (hasFever || hasAppetiteLoss || hasSevereMilk || isSystemicIllness)) ||
    (hasAppetiteLoss && hasFever);

  const lab = inferPathogenFromLab(culture);

  // ---- Emergency Override (BYPASSES 4-group completeness gate!) ----
  const isSuspectedGangrenous =
    hasColdDiscoloredSkin ||
    (milk.has('brown_discolored') && milk.has('blood') && (hasSevereSystemic || hasWeakness || hasDehydration)) ||
    (milk.has('brown_discolored') && hasRecumbency);

  const emergencyOverrideTriggered =
    hasRecumbency ||
    hasDehydration ||
    hasRapidDeterioration ||
    isSuspectedGangrenous ||
    (hasWeakness && (hasFever || hasAppetiteLoss || hasSevereMilk));

  const groupCheck = evaluateClinicalGroupCompleteness(symptoms);

  // Result status (STRICT: never LAB CONFIRMED without real lab report)
  let resultStatus = 'TENTATIVE';
  if (lab.status === 'yes' && (lab.confirmed || lab.noGrowth)) {
    resultStatus = 'LAB CONFIRMED';
  } else if (lab.status === 'pending') {
    resultStatus = 'CULTURE PENDING';
  }

  // ---- Prior antibiotic analysis ----
  const priorAntibioticOnly = previousAntibiotics.filter((p) => {
    const med = getMedicineById(p.medicineId);
    return !med || med.isAntibiotic;
  });
  const hasFailedPriorAbx =
    hadPreviousAntibiotics &&
    priorAntibioticOnly.some(
      (p) =>
        p.outcome === 'no_improvement' ||
        p.outcome === 'worsened' ||
        p.outcome === 'relapsed' ||
        p.outcome === 'partially_improved'
    );

  // ---- Minimum 4-group check (skipped ONLY for emergency override or lab-confirmed report) ----
  if (!emergencyOverrideTriggered && !groupCheck.isComplete && !lab.confirmed && !lab.noGrowth) {
    explanations.push({
      ruleId: 'incomplete_clinical_groups',
      textEn: `Only ${groupCheck.completedCount} of 4 independent clinical groups were entered. Missing: ${groupCheck.missingGroups.join(', ').replace(/_/g, ' ')}. Complete all 4 groups in Step 1 before generating a preliminary pathogen assessment.`,
      textHi: `4 स्वतंत्र नैदानिक समूहों में से केवल ${groupCheck.completedCount} दर्ज किए गए हैं। छूटे समूह: ${groupCheck.missingGroups.join(', ')}। प्रारंभिक रोगाणु आकलन से पहले चरण 1 में सभी 4 समूह पूरा करें।`,
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    return {
      primaryCondition: 'insufficient_information',
      differentials: [],
      severity: 'mild',
      suspectedPathogen: 'unknown',
      suspectedPathogenCandidates: [],
      evidenceLevel: 'insufficient_evidence',
      confidenceCategory: 'insufficient_evidence',
      resultStatus,
      isLabConfirmed: false,
      isActiveInfection: false,
      isChronicTissueDamage: hasFibrosis,
      isSystemicIllness,
      isEmergency: false,
      emergencyOverride: false,
      requiresCMTOrSCC: false,
      noBacterialGrowth: false,
      insufficientInfo: true,
      clinicalGroupCheck: groupCheck,
      state: stateName,
      regionalEvidence,
      ruleConfigVersion,
      previousTreatmentInfluenceEn: null,
      previousTreatmentInfluenceHi: null,
      recommendedInvestigations: ['inv_vet_physical_exam', 'inv_milk_culture_ast'],
      ruleExplanations: explanations,
      sourceIds: Array.from(sourceIds),
    };
  }

  let previousTreatmentInfluenceEn = null;
  let previousTreatmentInfluenceHi = null;
  if (hadPreviousAntibiotics && previousAntibiotics.length > 0) {
    const shortEntries = previousAntibiotics.filter((p) => {
      const d = Number(p.durationDays);
      return d > 0 && d < 3;
    });
    const failedCount = previousAntibiotics.filter(
      (p) => p.outcome === 'no_improvement' || p.outcome === 'worsened' || p.outcome === 'relapsed'
    ).length;
    const improvedCount = previousAntibiotics.filter((p) => p.outcome === 'fully_improved').length;
    const partialCount = previousAntibiotics.filter((p) => p.outcome === 'partially_improved').length;

    previousTreatmentInfluenceEn = `${previousAntibiotics.length} medicine(s) recorded (${priorAntibioticOnly.length} antibacterial): ${failedCount} failed/worsened/relapsed, ${partialCount} partially improved, ${improvedCount} fully improved.${shortEntries.length > 0 ? ` ${shortEntries.length} short-duration (<3 day) entry/entries noted.` : ''} Previously failed antibiotics are excluded from blind re-selection.`;
    previousTreatmentInfluenceHi = `${previousAntibiotics.length} दवा दर्ज (${priorAntibioticOnly.length} एंटीबायोटिक): ${failedCount} असफल/बिगड़ा/लौटा, ${partialCount} आंशिक सुधार, ${improvedCount} पूर्ण सुधार।${shortEntries.length > 0 ? ` ${shortEntries.length} कम अवधि (<3 दिन) प्रविष्टि।` : ''} असफल दवाओं को बिना कल्चर दोबारा नहीं चुना जाएगा।`;

    explanations.push({
      ruleId: 'prior_treatment_history_considered',
      textEn: previousTreatmentInfluenceEn,
      textHi: previousTreatmentInfluenceHi,
      sourceIds: ['msd_cattle', 'icar_haryana_2024'],
    });
  }

  if (lab.status === 'pending') {
    explanations.push({
      ruleId: 'culture_pending_notice',
      textEn:
        'Laboratory culture is marked PENDING. Assessment below is provisional only and must be updated via "Update Culture Report" once lab results arrive.',
      textHi:
        'प्रयोगशाला कल्चर "लंबित (PENDING)" चिह्नित है। नीचे दिया गया आकलन अस्थायी है और रिपोर्ट आने पर "कल्चर रिपोर्ट जोड़ें" से अपडेट किया जाना चाहिए।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  } else if (lab.noGrowth) {
    explanations.push({
      ruleId: 'lab_no_growth',
      textEn:
        'Culture returned NO bacterial growth. Consider prior antibiotic suppression, intermittent shedding, Mycoplasma spp., fungi/yeasts, or non-infectious udder damage before repeating antibiotics.',
      textHi:
        'कल्चर रिपोर्ट में कोई जीवाणु वृद्धि नहीं मिली। दोबारा एंटीबायोटिक देने से पहले पिछली दवा का असर, माइकोप्लाज्मा, फफूंद या गैर-संक्रामक थन क्षति पर विचार करें।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  } else if (lab.confirmed) {
    explanations.push({
      ruleId: 'lab_confirmed_priority',
      textEn:
        'Laboratory culture/sensitivity takes priority over symptom-based predictions for pathogen identification and antimicrobial selection.',
      textHi:
        'रोगाणु की पहचान और एंटीबायोटिक चयन में लक्षण-आधारित अनुमान की तुलना में प्रयोगशाला कल्चर व सेंसिटिविटी को सर्वोच्च प्राथमिकता दी गई है।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  }

  const individualQuarterCount = ['front_left', 'front_right', 'rear_left', 'rear_right'].filter((q) =>
    quarters.has(q)
  ).length;
  const isMultipleQuarters =
    quarters.has('multiple') || quarters.has('all') || individualQuarterCount >= 2;

  const isSevereToxic =
    !isSuspectedGangrenous &&
    (emergencyOverrideTriggered ||
      hasSevereSystemic ||
      (isSystemicIllness &&
        (milk.has('watery') || milk.has('thin_serous') || milk.has('brown_discolored')) &&
        (hasFever || hasAppetiteLoss || hasDehydration)));

  const isPureFibrosis =
    !emergencyOverrideTriggered &&
    hasFibrosis &&
    !hasAcuteLocalInflammation &&
    !hasAbnormalMilk &&
    !isSystemicIllness &&
    !lab.confirmed;

  const isSubclinical =
    !isSuspectedGangrenous &&
    !isSevereToxic &&
    !isPureFibrosis &&
    !hasAbnormalMilk &&
    !hasAcuteLocalInflammation &&
    !hasHardness &&
    !isSystemicIllness;

  let primaryCondition = 'clinical_mastitis';
  let severity = 'mild';
  let isActiveInfection = true;
  let isChronicTissueDamage = hasFibrosis;
  let isEmergency = false;
  let requiresCMTOrSCC = false;
  const differentials = [];

  if (isSuspectedGangrenous) {
    primaryCondition = 'gangrenous_mastitis';
    severity = 'emergency';
    isEmergency = true;
    explanations.push({
      ruleId: 'gangrenous_emergency',
      textEn:
        'EMERGENCY OVERRIDE: Discolored/cold udder tissue and/or bloody-brown secretion with severe systemic signs indicates suspected gangrenous mastitis — seek immediate emergency veterinary intervention.',
      textHi:
        'आपातकालीन ओवरराइड: थन की ठंडी/रंग बदली त्वचा व/या खून-भूरा स्राव व गंभीर शारीरिक लक्षण संदिग्ध गैंग्रीनस थनैला दर्शाते हैं — तत्काल पशु चिकित्सा सहायता लें।',
      sourceIds: ['msd_overview', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'severe_toxic_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Severe endotoxemic coliform mastitis can mimic early ischemic/gangrenous changes.',
      reasonHi: 'गंभीर टॉक्सिक कोलीफॉर्म थनैला प्रारंभिक गैंग्रीनस जैसा दिख सकता है।',
    });
    investigations.add('inv_emergency_vet_exam');
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cbc_hydration');
  } else if (isSevereToxic) {
    primaryCondition = 'severe_toxic_mastitis';
    severity = 'emergency';
    isEmergency = true;
    explanations.push({
      ruleId: 'toxic_emergency',
      textEn:
        'EMERGENCY OVERRIDE: Critical systemic/deterioration sign detected (recumbency, marked dehydration, severe weakness, rapid deterioration, or toxemia). Do NOT rely on a routine two-antibiotic shortlist — seek urgent veterinary intervention immediately.',
      textHi:
        'आपातकालीन ओवरराइड: गंभीर शारीरिक संकट लक्षण (बैठ जाना, निर्जलीकरण, अत्यधिक कमजोरी, तेजी से बिगड़ना) मिले हैं। नियमित दो-दवा सूची के बजाय तुरंत पशु चिकित्सक से संपर्क करें।',
      sourceIds: ['msd_cattle', 'msd_overview'],
    });
    differentials.push({
      diseaseId: 'acute_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Rapidly progressing acute bacterial mastitis with systemic response.',
      reasonHi: 'तेजी से बढ़ता तीव्र जीवाणु थनैला जिसमें संपूर्ण शरीर प्रभावित है।',
    });
    if (milk.has('blood') || milk.has('brown_discolored')) {
      differentials.push({
        diseaseId: 'gangrenous_mastitis',
        likelihood: 'low',
        reasonEn: 'Monitor udder/teat skin closely for coldness or blue/purple/black discoloration.',
        reasonHi: 'थन त्वचा के ठंडा होने या नीला/काला पड़ने की कड़ी निगरानी रखें।',
      });
    }
    investigations.add('inv_emergency_vet_exam');
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cbc_hydration');
  } else if (lab.confirmed && lab.group === 'mixed_infection') {
    primaryCondition = 'mixed_infection_suspected';
    severity = isSystemicIllness ? 'severe' : hasAcuteLocalInflammation ? 'moderate' : 'mild';
    explanations.push({
      ruleId: 'lab_mixed_infection',
      textEn: 'Culture reported mixed/polymicrobial bacterial growth. Interpret carefully for contamination vs true mixed infection.',
      textHi: 'कल्चर रिपोर्ट में मिश्रित वृद्धि मिली है। संक्रमण बनाम नमूना संदूषण का पशु चिकित्सक द्वारा मूल्यांकन करें।',
      sourceIds: ['msd_cattle', 'icar_haryana_2024'],
    });
    differentials.push({
      diseaseId: 'clinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Active clinical episode with overlapping bacterial isolates.',
      reasonHi: 'मिश्रित जीवाणु आइसोलेट वाला सक्रिय क्लीनिकल थनैला।',
    });
    investigations.add('inv_milk_culture_ast');
  } else if (isPureFibrosis) {
    primaryCondition = 'fibrosis_chronic_damage';
    severity = 'mild';
    isActiveInfection = false;
    isChronicTissueDamage = true;
    requiresCMTOrSCC = true;
    explanations.push({
      ruleId: 'fibrosis_not_active_infection',
      textEn:
        'Fibrosis / firm scar tissue or shrunken quarter detected WITHOUT active inflammation or abnormal milk. Classified as chronic tissue damage, NOT active bacterial infection.',
      textHi:
        'सक्रिय सूजन या असामान्य दूध के बिना फाइब्रोसिस / सिकुड़ा थन मिला है। इसे सक्रिय संक्रमण नहीं बल्कि स्थायी ऊतक क्षति माना गया है।',
      sourceIds: ['msd_overview', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'subclinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Hidden low-grade infection can coexist in fibrotic quarters — confirm with CMT/SCC.',
      reasonHi: 'फाइब्रोसिस वाले थन में छिपा संक्रमण भी हो सकता है — CMT/SCC से जांच करें।',
    });
    investigations.add('inv_cmt_scc');
    investigations.add('inv_milk_culture_ast');
  } else if (isSubclinical) {
    primaryCondition = 'subclinical_mastitis';
    severity = 'mild';
    isActiveInfection = lab.confirmed;
    requiresCMTOrSCC = true;
    explanations.push({
      ruleId: 'subclinical_requires_testing',
      textEn: hasReducedYield
        ? 'No visible udder inflammation or milk abnormality; only reduced milk yield noted. Subclinical mastitis requires CMT/SCC screening.'
        : 'No visible signs of clinical mastitis reported. Use CMT or SCC screening to check for subclinical mastitis.',
      textHi: hasReducedYield
        ? 'थन में दृश्य सूजन या खराब दूध नहीं, केवल दूध में कमी है। सबक्लीनिकल थनैला हेतु CMT/SCC जांच आवश्यक है।'
        : 'क्लीनिकल थनैला के दृश्य लक्षण नहीं हैं। सबक्लीनिकल जांच के लिए CMT या SCC परीक्षण करें।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    investigations.add('inv_cmt_scc');
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_milking_hygiene_audit');
  } else if (symptoms.duration === 'recurrent_chronic' && hasFailedPriorAbx) {
    primaryCondition = 'recurrent_mastitis';
    severity = isSystemicIllness || hasSevereMilk ? 'severe' : hasAcuteLocalInflammation ? 'moderate' : 'mild';
    isActiveInfection = hasAbnormalMilk || hasAcuteLocalInflammation || isSystemicIllness || lab.confirmed;
    explanations.push({
      ruleId: 'recurrent_failed_treatment',
      textEn:
        'Recurrent/chronic episode with prior incomplete or failed antibiotic response. Consider resistant pathogen, biofilm/S. aureus, Mycoplasma, or yeast/fungi.',
      textHi:
        'पिछले असफल/आंशिक एंटीबायोटिक उपचार के साथ बार-बार होने वाला थनैला। प्रतिरोधी जीवाणु, स्टैफ. ऑरियस, माइकोप्लाज्मा या फफूंद की संभावना पर विचार करें।',
      sourceIds: ['icar_haryana_2024', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'chronic_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Persistent intramammary infection with progressive glandular changes.',
      reasonHi: 'लंबे समय से चला आ रहा संक्रमण जिसमें थन के ऊतकों में बदलाव हो सकता है।',
    });
    if (hasFibrosis) {
      differentials.push({
        diseaseId: 'fibrosis_chronic_damage',
        likelihood: 'moderate',
        reasonEn: 'Concurrent scarring lowers penetration and expected cure rate.',
        reasonHi: 'साथ में मौजूद फाइब्रोसिस दवा के असर को कम करता है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_fungal_mycoplasma_screen');
    investigations.add('inv_cmt_scc');
  } else if (symptoms.duration === 'gt_7d' || (symptoms.duration === 'recurrent_chronic' && !hasFailedPriorAbx)) {
    primaryCondition = 'chronic_mastitis';
    severity = isSystemicIllness ? 'severe' : hasSevereMilk || hasAcuteLocalInflammation ? 'moderate' : 'mild';
    explanations.push({
      ruleId: 'chronic_duration',
      textEn: 'Symptoms >7 days or chronic history indicate chronic mastitis. Evaluate fibrosis and avoid repeated blind antibiotics.',
      textHi: '7 दिन से अधिक की अवधि क्रॉनिक थनैला दर्शाती है। फाइब्रोसिस की जांच करें और बिना कल्चर बार-बार दवा न बदलें।',
      sourceIds: ['msd_overview', 'icar_haryana_2024'],
    });
    if (hasFibrosis) {
      differentials.push({
        diseaseId: 'fibrosis_chronic_damage',
        likelihood: 'moderate',
        reasonEn: 'Long-standing infection often causes permanent scar tissue.',
        reasonHi: 'लंबे थनैला से स्थायी फाइब्रोसिस बन सकता है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cmt_scc');
  } else if (
    hasFailedPriorAbx &&
    priorAntibioticOnly.some((p) => p.outcome === 'relapsed' || p.outcome === 'no_improvement')
  ) {
    primaryCondition = 'recurrent_mastitis';
    severity = isSystemicIllness ? 'severe' : hasAcuteLocalInflammation || hasSevereMilk ? 'moderate' : 'mild';
    explanations.push({
      ruleId: 'prior_relapse_failure',
      textEn: 'Prior antibiotic failed or relapsed — classified as recurrent/non-responsive mastitis requiring culture & sensitivity.',
      textHi: 'पिछले एंटीबायोटिक से आराम नहीं मिला या रोग लौटा — कल्चर व सेंसिटिविटी की सलाह है।',
      sourceIds: ['icar_haryana_2024', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'clinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Active clinical episode possibly involving resistant bacteria.',
      reasonHi: 'संभावित प्रतिरोधी जीवाणु वाला सक्रिय क्लीनिकल थनैला।',
    });
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_fungal_mycoplasma_screen');
  } else if (
    (symptoms.duration === 'lt_24h' || symptoms.duration === 'd_1_3') &&
    (hasAcuteLocalInflammation || hasFever || hasAppetiteReduced)
  ) {
    primaryCondition = 'acute_mastitis';
    severity =
      isSystemicIllness || (hasSevereMilk && hasAcuteLocalInflammation && isMultipleQuarters)
        ? 'severe'
        : hasAcuteLocalInflammation || hasAbnormalMilk
        ? 'moderate'
        : 'mild';
    explanations.push({
      ruleId: 'acute_onset',
      textEn: 'Rapid-onset mastitis (≤72 hours) with active udder inflammation and/or systemic signs indicates acute clinical mastitis.',
      textHi: 'तेज शुरुआत (≤72 घंटे) के साथ सक्रिय थन सूजन व/या बुखार तीव्र क्लीनिकल थनैला दर्शाता है।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    differentials.push({
      diseaseId: 'clinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Mild–moderate clinical mastitis if systemic signs stay absent.',
      reasonHi: 'यदि शारीरिक लक्षण न हों तो हल्का–मध्यम क्लीनिकल थनैला।',
    });
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_vet_physical_exam');
  } else {
    primaryCondition = 'clinical_mastitis';
    severity = isSystemicIllness
      ? 'severe'
      : hasAcuteLocalInflammation || hasSevereMilk || isMultipleQuarters
      ? 'moderate'
      : 'mild';
    explanations.push({
      ruleId: 'clinical_default',
      textEn: 'Visible milk abnormality and/or localized udder signs without severe systemic collapse indicate active clinical mastitis.',
      textHi: 'दूध असामान्यता और/या स्थानीय थन लक्षण (बिना गंभीर संकट के) सक्रिय क्लीनिकल थनैला दर्शाते हैं।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    if (hasHardness || hasFibrosis) {
      differentials.push({
        diseaseId: 'chronic_mastitis',
        likelihood: 'moderate',
        reasonEn: 'Hardness/fibrosis suggests an underlying prolonged process.',
        reasonHi: 'कठोरता/फाइब्रोसिस लंबे संक्रमण का संकेत देता है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
  }

  // Regional context — STRICTLY separated Haryana vs Punjab (zero cross-state transfer!)
  if (stateName === 'Punjab') {
    explanations.push({
      ruleId: 'punjab_regional_separation',
      textEn: `Punjab regional evidence loaded separately (${regionalEvidence.studies.length} study record(s); verification pending full-text review). Haryana antibiogram percentages are NOT transferred to Punjab.`,
      textHi: `पंजाब का क्षेत्रीय प्रमाण अलग से लोड किया गया (${regionalEvidence.studies.length} अध्ययन; पूर्ण-पाठ सत्यापन लंबित)। हरियाणा के प्रतिशत पंजाब पर लागू नहीं किए जाते।`,
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  } else if (animal.species === 'buffalo') {
    sourceIds.add('icar_buffalo_2024');
    explanations.push({
      ruleId: 'buffalo_haryana_context',
      textEn:
        'Haryana buffalo evidence note (ICAR IJAnS 2024, PARTIAL_ABSTRACT): reported high neomycin resistance (76.36%) and moderate gentamicin sensitivity (55.99%) among referral isolates. Regional data CANNOT replace this animal’s culture & sensitivity test.',
      textHi:
        'हरियाणा भैंस प्रमाण नोट (ICAR IJAnS 2024): रेफरल नमूनों में नियोमाइसिन प्रतिरोध (76.36%) और जेंटामाइसिन संवेदनशीलता (55.99%) दर्ज हुई है। क्षेत्रीय डेटा व्यक्तिगत कल्चर का विकल्प नहीं है।',
      sourceIds: ['icar_buffalo_2024'],
    });
  } else {
    sourceIds.add('icar_haryana_2024');
    explanations.push({
      ruleId: 'cow_haryana_context',
      textEn:
        'Haryana cattle evidence note (ICAR 2023–2024, PARTIAL_ABSTRACT): Gram-positive organisms dominate overall referral submissions; district-level resistance varies significantly. Regional percentages are NOT individual cure probabilities.',
      textHi:
        'हरियाणा गाय प्रमाण नोट (ICAR 2023–2024): रेफरल नमूनों में ग्राम-पॉजिटिव जीवाणु प्रमुख रहे; जिलों के बीच प्रतिरोध में बड़ा अंतर है। क्षेत्रीय प्रतिशत किसी एक पशु के ठीक होने की गारंटी नहीं हैं।',
      sourceIds: ['icar_haryana_2024'],
    });
  }

  if (symptoms.milkPhoto1 || symptoms.milkPhoto2) {
    explanations.push({
      ruleId: 'photo_supplementary_only',
      textEn:
        'Attached milk photographs document visible abnormalities only. Photographs CANNOT identify bacterial pathogens or replace laboratory culture.',
      textHi:
        'संलग्न दूध की तस्वीरें केवल दृश्य असामान्यता का रिकॉर्ड हैं। तस्वीरें जीवाणु की पहचान नहीं कर सकतीं और कल्चर का विकल्प नहीं हैं।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  }

  // ---- Possible Pathogen Group & Qualitative Confidence Category (NO numeric %) ----
  let suspectedPathogen = 'unknown';
  let pathogenCandidates = [];
  let confidenceCategory = 'insufficient_evidence';

  if (lab.noGrowth) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = ['mycoplasma', 'yeast_fungi'];
    confidenceCategory = 'insufficient_evidence';
  } else if (lab.confirmed) {
    suspectedPathogen = lab.group;
    pathogenCandidates = lab.group === 'unknown' ? [] : [lab.group];
    confidenceCategory = 'higher_evidence';
  } else if (isPureFibrosis) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = [];
    confidenceCategory = 'insufficient_evidence';
  } else if (isSubclinical) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = ['staphylococcus_aureus', 'cns_staphylococcus', 'streptococcus_agalactiae'];
    confidenceCategory = 'insufficient_evidence';
  } else {
    // Provisional development scoring layer (explicit, versioned, admin-editable — NOT clinically validated!)
    const scores = {
      staphylococcus_aureus: 1,
      cns_staphylococcus: 1,
      streptococcus_agalactiae: 1,
      streptococcus_dysgalactiae: 0,
      streptococcus_uberis: 0,
      e_coli: 1,
      klebsiella: 0,
      other_coliforms: 0,
      mycoplasma: 0,
      trueperella_other: 0,
      yeast_fungi: 0,
    };

    if (milk.has('watery') || milk.has('thin_serous') || milk.has('brown_discolored')) {
      scores.e_coli += weights.watery_coliform;
      scores.klebsiella += weights.watery_klebsiella;
      scores.other_coliforms += weights.watery_other_coliform;
    }
    if (isSystemicIllness || isSevereToxic) {
      scores.e_coli += weights.systemic_coliform;
      scores.klebsiella += weights.systemic_klebsiella;
    }
    if (hasColdDiscoloredSkin || (milk.has('blood') && hasSevereSystemic)) {
      scores.staphylococcus_aureus += weights.blood_severe_staph_aureus;
      scores.e_coli += 2;
    }
    if (milk.has('flakes') || milk.has('clots')) {
      scores.staphylococcus_aureus += weights.clots_staph_aureus;
      scores.streptococcus_agalactiae += weights.clots_strep;
      scores.streptococcus_uberis += 1;
      scores.cns_staphylococcus += 1;
    }
    if (milk.has('blood') && !hasSevereSystemic) {
      scores.streptococcus_dysgalactiae += 2;
      scores.staphylococcus_aureus += 1;
    }
    if (hasFibrosis || symptoms.duration === 'gt_7d' || symptoms.duration === 'recurrent_chronic') {
      scores.staphylococcus_aureus += weights.chronic_staph_aureus;
      scores.mycoplasma += weights.chronic_mycoplasma;
    }
    if (isMultipleQuarters && milk.has('watery') && !hasFever) {
      scores.mycoplasma += weights.multi_watery_mycoplasma;
    }
    if (milk.has('pus_like') || (milk.has('yellow') && hasHardness)) {
      scores.trueperella_other += weights.pus_trueperella;
    }
    if (hasFailedPriorAbx && milk.has('watery')) {
      scores.yeast_fungi += weights.prior_fail_yeast;
      scores.mycoplasma += weights.prior_fail_mycoplasma;
    }
    if (animal.lactationStatus === 'dry' && milk.has('pus_like')) {
      scores.trueperella_other += 3;
    }

    const sorted = Object.entries(scores)
      .filter(([, s]) => s >= 3)
      .sort((a, b) => b[1] - a[1]);

    if (sorted.length > 0) {
      suspectedPathogen = sorted[0][0];
      pathogenCandidates = sorted.slice(0, 3).map(([id]) => id);
      confidenceCategory = sorted[0][1] >= 6 ? 'moderate_evidence' : 'limited_evidence';
    } else {
      suspectedPathogen = 'unknown';
      pathogenCandidates = ['staphylococcus_aureus', 'streptococcus_agalactiae', 'e_coli'];
      confidenceCategory = 'limited_evidence';
    }
  }

  // Backward-compatible legacy evidenceLevel mapping
  const evidenceLevelMap = {
    higher_evidence: 'confirmed_lab',
    moderate_evidence: 'strongly_suspected',
    limited_evidence: 'possible',
    insufficient_evidence: 'insufficient_evidence',
  };

  return {
    primaryCondition,
    differentials: differentials.slice(0, 2),
    severity,
    suspectedPathogen,
    suspectedPathogenCandidates: pathogenCandidates,
    confidenceCategory,
    evidenceLevel: evidenceLevelMap[confidenceCategory] || 'possible',
    resultStatus,
    isLabConfirmed: lab.confirmed,
    isActiveInfection,
    isChronicTissueDamage,
    isSystemicIllness,
    isEmergency,
    emergencyOverride: emergencyOverrideTriggered,
    requiresCMTOrSCC,
    noBacterialGrowth: lab.noGrowth,
    insufficientInfo: false,
    clinicalGroupCheck: groupCheck,
    state: stateName,
    regionalEvidence,
    ruleConfigVersion,
    previousTreatmentInfluenceEn,
    previousTreatmentInfluenceHi,
    recommendedInvestigations: Array.from(investigations),
    ruleExplanations: explanations,
    sourceIds: Array.from(sourceIds),
  };
}

/**
 * Compares an original preliminary assessment with a revised post-culture assessment,
 * highlighting what changed and flagging any mismatch against the preliminary shortlist.
 */
export function comparePreliminaryAndCulture(origDiag, origTx, revDiag, revTx, culture) {
  const changes = [];
  if (origDiag?.suspectedPathogen !== revDiag?.suspectedPathogen) {
    changes.push({
      field: 'pathogen',
      before: origDiag?.suspectedPathogen || 'unknown',
      after: revDiag?.suspectedPathogen || 'unknown',
    });
  }
  if (origDiag?.resultStatus !== revDiag?.resultStatus) {
    changes.push({
      field: 'resultStatus',
      before: origDiag?.resultStatus || 'TENTATIVE',
      after: revDiag?.resultStatus || 'LAB CONFIRMED',
    });
  }
  if (origDiag?.primaryCondition !== revDiag?.primaryCondition) {
    changes.push({
      field: 'primaryCondition',
      before: origDiag?.primaryCondition || '',
      after: revDiag?.primaryCondition || '',
    });
  }

  const origShortlistIds = (origTx?.recommendations || []).map((r) => r.medicineId);
  const revShortlistIds = (revTx?.recommendations || []).map((r) => r.medicineId);
  const resistant = Array.isArray(culture?.resistantAntibiotics) ? culture.resistantAntibiotics : [];
  const mismatches = [];

  for (const rec of origTx?.recommendations || []) {
    const isResistant = resistant.some((entry) => {
      const clean = String(entry).replace(/^custom:/i, '').toLowerCase();
      return (
        entry === rec.medicineId ||
        String(rec.medicineName || '').toLowerCase().includes(clean) ||
        (rec.activeIngredients || []).some((a) => a.toLowerCase().includes(clean) || clean.includes(a.toLowerCase()))
      );
    });
    if (isResistant) {
      mismatches.push({
        medicineId: rec.medicineId,
        medicineName: rec.medicineName,
        reasonEn: `Preliminary option "${rec.medicineName}" was reported RESISTANT on the laboratory culture report — STOP/DO NOT use without veterinary reassessment.`,
        reasonHi: `प्रारंभिक विकल्प "${rec.medicineNameHi || rec.medicineName}" प्रयोगशाला रिपोर्ट में प्रतिरोधी (Resistant) पाया गया है।`,
      });
    } else if (!revShortlistIds.includes(rec.medicineId) && revTx?.recommendationStatus === 'lab_guided') {
      mismatches.push({
        medicineId: rec.medicineId,
        medicineName: rec.medicineName,
        reasonEn: `Preliminary option "${rec.medicineName}" was replaced after culture & sensitivity review.`,
        reasonHi: `कल्चर व सेंसिटिविटी समीक्षा के बाद प्रारंभिक विकल्प "${rec.medicineNameHi || rec.medicineName}" बदल दिया गया है।`,
      });
    }
  }

  return {
    comparedAt: new Date().toISOString(),
    changes,
    origShortlistIds,
    revShortlistIds,
    mismatches,
    hasMismatch: mismatches.length > 0,
  };
}
