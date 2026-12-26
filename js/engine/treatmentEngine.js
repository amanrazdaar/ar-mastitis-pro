import {
  VERIFY_PRODUCT_MSG_EN,
  VERIFY_PRODUCT_MSG_HI,
  formatMedicineName,
  getAllMedicines,
  getMedicineById,
} from '../data/medicines.js';
import {
  checkRegulatoryRestriction,
  isMedicineEligibleForAutoRecommendation,
  recheckDatabaseCompliance,
} from '../data/regulations.js';

function normalizeToken(val) {
  return String(val || '')
    .replace(/^custom:/i, '')
    .trim()
    .toLowerCase();
}

function medicineMatchesList(med, list) {
  if (!Array.isArray(list) || list.length === 0) return false;
  const medIdLower = med.id.toLowerCase();
  const medNameLower = String(med.nameEn || '').toLowerCase();
  const medBrandLower = String(med.brand || '').toLowerCase();
  const activesLower = (med.activeIngredients || []).map((a) => a.toLowerCase());

  return list.some((entry) => {
    const clean = normalizeToken(entry);
    if (!clean) return false;
    if (String(entry).toLowerCase() === medIdLower) return true;
    if (medNameLower === clean || medNameLower.includes(clean)) return true;
    if (medBrandLower && (medBrandLower === clean || medBrandLower.includes(clean))) return true;
    return activesLower.some((act) => act.includes(clean) || clean.includes(act));
  });
}

function analyzePriorUsage(med, previous) {
  const hits = (previous || []).filter((p) => {
    if (p.medicineId === med.id) return true;
    if (p.customMedicineName) {
      const clean = p.customMedicineName.toLowerCase();
      if (
        String(med.nameEn || '').toLowerCase().includes(clean) ||
        (med.activeIngredients || []).some((a) => a.toLowerCase().includes(clean))
      ) {
        return true;
      }
    }
    if (p.activeIngredients) {
      const actives = String(p.activeIngredients)
        .toLowerCase()
        .split(/[+,;/]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (
        actives.some((act) =>
          (med.activeIngredients || []).some(
            (ma) => ma.toLowerCase().includes(act) || act.includes(ma.toLowerCase())
          )
        )
      ) {
        return true;
      }
    }
    const priorMed = getMedicineById(p.medicineId);
    if (priorMed) {
      return (med.activeIngredients || []).some((act) =>
        (priorMed.activeIngredients || []).some(
          (pa) => pa.toLowerCase().includes(act.toLowerCase()) || act.toLowerCase().includes(pa.toLowerCase())
        )
      );
    }
    return false;
  });

  if (hits.length === 0) return { used: false, failed: false, shortCourse: false, outcome: null, days: null };

  const failed = hits.some(
    (p) => p.outcome === 'no_improvement' || p.outcome === 'worsened' || p.outcome === 'relapsed'
  );
  const partial = hits.some((p) => p.outcome === 'partially_improved');
  const days = hits.map((p) => Number(p.durationDays) || 0).filter((n) => n > 0);
  const maxDays = days.length ? Math.max(...days) : null;
  const shortCourse = maxDays !== null && maxDays < 3;

  return {
    used: true,
    failed,
    partial,
    shortCourse,
    days: maxDays,
    outcome: hits[hits.length - 1].outcome,
  };
}

function choosePreferredRoute(med, diagnosis) {
  if ((diagnosis.isSystemicIllness || diagnosis.isEmergency) && (med.routes || []).includes('injectable')) {
    return 'injectable';
  }
  if ((med.routes || []).includes('intramammary')) return 'intramammary';
  return (med.routes && med.routes[0]) || 'other';
}

function isGramPositivePathogen(p) {
  return (
    p === 'staphylococcus' ||
    p === 'staphylococcus_aureus' ||
    p === 'cns_staphylococcus' ||
    p === 'streptococcus' ||
    p === 'streptococcus_agalactiae' ||
    p === 'streptococcus_dysgalactiae' ||
    p === 'streptococcus_uberis'
  );
}

function isColiformPathogen(p) {
  return p === 'e_coli' || p === 'klebsiella' || p === 'other_coliforms';
}

function buildCandidate(med, rank, match, animal, diagnosis, rationaleEn, rationaleHi) {
  const cautionsEn = [];
  const cautionsHi = [];

  if (med.regionalResistanceWarning) {
    const matchRegion =
      !med.regionalResistanceWarning.region ||
      !diagnosis.state ||
      med.regionalResistanceWarning.region === diagnosis.state;
    const matchSpecies =
      !med.regionalResistanceWarning.species ||
      med.regionalResistanceWarning.species === 'both' ||
      med.regionalResistanceWarning.species === animal.species;
    if (matchRegion && matchSpecies) {
      cautionsEn.push(med.regionalResistanceWarning.warningEn);
      cautionsHi.push(med.regionalResistanceWarning.warningHi);
    }
  }
  if (med.regulatoryNoteEn) cautionsEn.push(med.regulatoryNoteEn);
  if (med.regulatoryNoteHi) cautionsHi.push(med.regulatoryNoteHi);
  if (diagnosis.isSystemicIllness) {
    cautionsEn.push(
      'Systemic illness present: intramammary treatment alone is NOT sufficient. Supportive fluids, anti-inflammatory care, and veterinary evaluation are required.'
    );
    cautionsHi.push(
      'शारीरिक बीमारी के लक्षण हैं: केवल इंट्रामैमरी ट्यूब पर्याप्त नहीं है। सहायक फ्लूइड, सूजन-रोधी उपचार व पशु चिकित्सकीय मूल्यांकन आवश्यक है।'
    );
  }
  if (animal.lactationStatus === 'dry') {
    cautionsEn.push('Dry-period animal: confirm dry-cow formulation approval and expected calving withdrawal.');
    cautionsHi.push('शुष्क अवधि: ड्राई-काउ उत्पाद अनुमोदन और ब्याने तक की विड्रॉल अवधि सत्यापित करें।');
  }
  if (match === 'untested') {
    cautionsEn.push('Not confirmed by individual animal culture/sensitivity. Collect an aseptic sample prior to initiating therapy.');
    cautionsHi.push('पशु के व्यक्तिगत कल्चर/सेंसिटिविटी से पुष्ट नहीं। उपचार से पहले स्वच्छ दूध नमूना लें।');
  }

  const milkWd = med.milkWithdrawalPeriod || med.verifiedMilkWithdrawal || null;
  const meatWd = med.meatWithdrawalPeriod || med.verifiedMeatWithdrawal || null;

  return {
    medicineId: med.id,
    medicineName: med.nameEn,
    medicineNameHi: med.nameHi,
    brand: med.brand || med.nameEn,
    formulation: med.formulation || null,
    activeIngredients: med.activeIngredients || [],
    rank,
    rationaleEn,
    rationaleHi,
    organismCoverageEn: med.spectrum?.notesEn || VERIFY_PRODUCT_MSG_EN,
    organismCoverageHi: med.spectrum?.notesHi || VERIFY_PRODUCT_MSG_HI,
    cultureSensitivityMatch: match,
    route: choosePreferredRoute(med, diagnosis),
    doseAndDurationEn: med.verifiedProductDoseAndDuration || VERIFY_PRODUCT_MSG_EN,
    doseAndDurationHi: med.verifiedProductDoseAndDuration || VERIFY_PRODUCT_MSG_HI,
    doseVerified: Boolean(med.verifiedProductDoseAndDuration),
    contraindicationsEn: med.contraindicationsEn || VERIFY_PRODUCT_MSG_EN,
    contraindicationsHi: med.contraindicationsHi || VERIFY_PRODUCT_MSG_HI,
    milkWithdrawalEn: milkWd || VERIFY_PRODUCT_MSG_EN,
    milkWithdrawalHi: milkWd || VERIFY_PRODUCT_MSG_HI,
    meatWithdrawalEn: meatWd || VERIFY_PRODUCT_MSG_EN,
    meatWithdrawalHi: meatWd || VERIFY_PRODUCT_MSG_HI,
    milkWithdrawalVerified: Boolean(milkWd),
    meatWithdrawalVerified: Boolean(meatWd),
    verificationSource: med.verificationSource || null,
    lastVerifiedDate: med.lastVerifiedDate || null,
    cautionsEn,
    cautionsHi,
    sourceIds: med.sourceIds || [],
  };
}

export function runTreatmentEngine(input) {
  const allMeds = getAllMedicines();
  const animal = input.animal || { species: 'cow', state: 'Haryana' };
  const diagnosis = input.diagnosis;
  const hadPreviousAntibiotics = Boolean(input.hadPreviousAntibiotics);
  const previousAntibiotics = Array.isArray(input.previousAntibiotics) ? input.previousAntibiotics : [];
  const culture = input.culture || { performed: false };
  const regulatoryRules = Array.isArray(input.regulatoryRules) ? input.regulatoryRules : [];

  const complianceAudit = recheckDatabaseCompliance(allMeds, regulatoryRules);
  let regulatoryFilteredCount = 0;

  const excluded = []; // Strictly NEVER contains prohibited medicine names!
  const emergencyWarningsEn = [];
  const emergencyWarningsHi = [];
  const adjunctiveEn = [];
  const adjunctiveHi = [];

  const farmerGuidanceEn = [
    'Contact a qualified veterinarian promptly for physical examination and proper diagnosis.',
    'Do NOT start, stop, or change antibiotic tubes/injections without veterinary advice.',
    'Discard milk from affected quarters safely — do NOT sell or feed treated/mastitic milk to humans or calves.',
    'Milk healthy quarters and healthy animals FIRST; milk affected animals/quarters LAST and clean hands thoroughly.',
    'Keep the animal in a clean, dry, well-bedded area and offer clean drinking water.',
  ];
  const farmerGuidanceHi = [
    'सही जांच और उपचार के लिए तुरंत योग्य पशु चिकित्सक से संपर्क करें।',
    'पशु चिकित्सक की सलाह के बिना कोई भी एंटीबायोटिक ट्यूब या इंजेक्शन शुरू, बंद या न बदलें।',
    'प्रभावित थन का दूध सुरक्षित रूप से नष्ट करें — इसे बेचें नहीं और न ही बछड़े या मानव उपयोग में लाएं।',
    'स्वस्थ पशुओं और स्वस्थ थनों को पहले दुहें; प्रभावित पशु/थन को सबसे अंत में दुहें और हाथ अच्छी तरह धोएं।',
    'पशु को साफ, सूखे और आरामदायक स्थान पर रखें और स्वच्छ पीने का पानी दें।',
  ];

  const supportiveCareEn = [
    'Frequent, gentle stripping of affected quarters to remove secretions/endotoxins (as advised by veterinarian).',
    'Fresh clean drinking water, shaded dry bedding, and strict milking hygiene (separate cloth/teat dip).',
    'Anti-inflammatory / analgesic medicines (NSAIDs) and steroids are NOT antibiotics; any supportive use must be prescribed by the attending veterinarian after checking hydration, pregnancy status, and label withdrawal.',
  ];
  const supportiveCareHi = [
    'प्रभावित थनों को बार-बार व धीरे से खाली करें ताकि स्राव/विषैले तत्व निकलें (चिकित्सक सलाह अनुसार)।',
    'स्वच्छ पीने का पानी, सूखा व छायादार स्थान और दुहाई स्वच्छता (अलग कपड़ा/टीट डिप) बनाए रखें।',
    'सूजन-रोधी (NSAIDs) व स्टेरॉइड एंटीबायोटिक नहीं हैं; इनका उपयोग केवल पशु चिकित्सक द्वारा तय किया जाए।',
  ];

  adjunctiveEn.push(...supportiveCareEn);
  adjunctiveHi.push(...supportiveCareHi);

  const systemicSupportRequired = diagnosis.isEmergency || diagnosis.isSystemicIllness;
  const immAloneInadequate = diagnosis.isEmergency || diagnosis.isSystemicIllness;

  // Non-antibiotic classification note
  excluded.push({
    medicineId: 'prednisolone',
    medicineName: 'Prednisolone (Steroid)',
    medicineNameHi: 'प्रेडनिसोलोन (स्टेरॉइड)',
    reason: 'non_antibiotic_alone',
    detailEn: 'Corticosteroid / anti-inflammatory ONLY — NOT an antibiotic. Never recommended as antibacterial therapy alone.',
    detailHi: 'केवल कॉर्टिकोस्टेरॉइड / सूजन-रोधी दवा — एंटीबायोटिक नहीं है। अकेले जीवाणु उपचार हेतु कभी अनुशंसित नहीं।',
  });

  // 1) Insufficient clinical information gate
  if (diagnosis.insufficientInfo || diagnosis.primaryCondition === 'insufficient_information') {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'insufficient_info',
      summaryEn:
        'Insufficient clinical information. Complete all four independent clinical groups in Step 1 (Milk appearance, Udder exam, General condition, Pattern/Duration/Quarters) before requesting treatment support.',
      summaryHi:
        'अपर्याप्त नैदानिक जानकारी। उपचार सहायता से पहले चरण 1 में चारों स्वतंत्र समूह (दूध, थन जांच, सामान्य स्थिति, अवधि/थन) पूरे करें।',
      recommendations: [],
      whyNotTwoChoicesEn: 'Minimum four-group clinical examination was not completed.',
      whyNotTwoChoicesHi: 'न्यूनतम चार-समूह नैदानिक जांच पूरी नहीं की गई है।',
      regulatoryFilteredCount: 0,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired: false,
      immAloneInadequate: false,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  // 2) EMERGENCY OVERRIDE — strictly skips routine two-antibiotic shortlist!
  if (diagnosis.isEmergency || diagnosis.emergencyOverride) {
    emergencyWarningsEn.push(
      'URGENT VETERINARY EMERGENCY: Severe toxic/gangrenous mastitis or critical deterioration sign detected (recumbency, marked dehydration, severe weakness, cold/discolored udder skin, or rapid deterioration).'
    );
    emergencyWarningsEn.push(
      'Routine two-antibiotic shortlist is SUSPENDED in this emergency pathway. Intramammary treatment ALONE is inadequate. Seek immediate on-site veterinary intervention (IV fluids/electrolytes, systemic stabilization, supportive care).'
    );
    emergencyWarningsHi.push(
      'तत्काल पशु चिकित्सा आपातकाल: गंभीर टॉक्सिक/गैंग्रीनस या तेजी से बिगड़ते लक्षण मिले हैं।'
    );
    emergencyWarningsHi.push(
      'इस आपातकालीन मार्ग में नियमित दो-दवा सूची स्थगित रखी गई है। केवल इंट्रामैमरी ट्यूब अपर्याप्त है — तुरंत पशु चिकित्सक से संपर्क करें (IV फ्लूइड व आपात देखभाल)।'
    );
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'emergency_vet_first',
      summaryEn:
        'EMERGENCY OVERRIDE ACTIVE: Do NOT rely on an automated antibiotic shortlist. Call a qualified veterinarian IMMEDIATELY for stabilization, physical examination, and systemic emergency care.',
      summaryHi:
        'आपातकालीन ओवरराइड सक्रिय: स्वचालित एंटीबायोटिक सूची पर निर्भर न रहें। स्थिरीकरण, जांच व आपातकालीन सिस्टमिक देखभाल के लिए तुरंत पशु चिकित्सक को बुलाएं।',
      recommendations: [],
      whyNotTwoChoicesEn:
        'Routine two-antibiotic selection is intentionally bypassed during an emergency override because immediate veterinary stabilization takes priority.',
      whyNotTwoChoicesHi:
        'आपातकालीन ओवरराइड के दौरान नियमित दो-दवा चयन जानबूझकर स्थगित किया जाता है ताकि तत्काल पशु चिकित्सकीय देखभाल को प्राथमिकता मिले।',
      regulatoryFilteredCount: 0,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired: true,
      immAloneInadequate: true,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  if (diagnosis.isSystemicIllness) {
    emergencyWarningsEn.push(
      'Systemic illness signs present (fever / appetite change / weakness). Intramammary treatment alone may be inadequate — prompt veterinary assessment recommended.'
    );
    emergencyWarningsHi.push(
      'शारीरिक बीमारी के लक्षण (बुखार / भूख कम / कमजोरी) मौजूद हैं। केवल इंट्रामैमरी ट्यूब अपर्याप्त हो सकती है — शीघ्र पशु चिकित्सक जांच कराएं।'
    );
  }

  const culturePerformed = Boolean(culture.performed && culture.status !== 'pending');
  const labSensitiveList = culturePerformed ? culture.sensitiveAntibiotics || [] : [];
  const labResistantList = culturePerformed ? culture.resistantAntibiotics || [] : [];
  const labIntermediateList = culturePerformed ? culture.intermediateAntibiotics || [] : [];

  // Count regulatory-filtered sensitive entries WITHOUT revealing prohibited names!
  for (const med of allMeds) {
    if (!med.isAntibiotic) continue;
    if (complianceAudit.restrictedIds.has(med.id) && medicineMatchesList(med, labSensitiveList)) {
      regulatoryFilteredCount++;
    }
  }
  for (const entry of labSensitiveList) {
    if (String(entry).startsWith('custom:')) {
      const cleanName = String(entry).slice(7).trim();
      if (checkRegulatoryRestriction(cleanName, cleanName, [cleanName], regulatoryRules)) {
        regulatoryFilteredCount++;
      }
    }
  }

  // Non-antibiotic pathways
  if (diagnosis.primaryCondition === 'fibrosis_chronic_damage') {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'no_antibiotic_indicated',
      summaryEn: 'Chronic structural udder fibrosis without active infection signs. Routine antibiotic therapy is NOT recommended — verify with CMT/SCC and culture first.',
      summaryHi: 'सक्रिय संक्रमण के लक्षणों के बिना स्थायी थन फाइब्रोसिस मिला है। नियमित एंटीबायोटिक अनुशंसित नहीं है — पहले CMT/SCC और कल्चर से पुष्टि करें।',
      recommendations: [],
      whyNotTwoChoicesEn: 'Fibrosis represents permanent scar tissue rather than a confirmed active bacterial infection.',
      whyNotTwoChoicesHi: 'फाइब्रोसिस सक्रिय जीवाणु संक्रमण नहीं बल्कि स्थायी ऊतक क्षति है।',
      regulatoryFilteredCount,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired,
      immAloneInadequate,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  if (diagnosis.primaryCondition === 'subclinical_mastitis' && !diagnosis.isLabConfirmed) {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'insufficient_evidence',
      summaryEn: 'Insufficient evidence for antibiotic recommendation. Confirm subclinical mastitis with CMT or SCC and obtain milk culture before considering treatment.',
      summaryHi: 'एंटीबायोटिक अनुशंसा के लिए पर्याप्त प्रमाण नहीं हैं। उपचार पर विचार करने से पहले CMT या SCC तथा मिल्क कल्चर से पुष्टि करें।',
      recommendations: [],
      whyNotTwoChoicesEn: 'Subclinical mastitis requires CMT/SCC confirmation and culture/sensitivity testing.',
      whyNotTwoChoicesHi: 'सबक्लीनिकल थनैला के लिए CMT/SCC पुष्टि और कल्चर जांच आवश्यक है।',
      regulatoryFilteredCount,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired,
      immAloneInadequate,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  if (diagnosis.noBacterialGrowth) {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'insufficient_evidence',
      summaryEn: 'Laboratory culture showed NO bacterial growth. Do NOT force blind antibiotic recommendations.',
      summaryHi: 'प्रयोगशाला कल्चर में कोई जीवाणु वृद्धि नहीं हुई। अंधे एंटीबायोटिक सुझाव न दें।',
      recommendations: [],
      whyNotTwoChoicesEn: 'No bacterial pathogen was isolated on culture, so antibiotic choices cannot be safely ranked.',
      whyNotTwoChoicesHi: 'कल्चर में कोई जीवाणु नहीं मिला, इसलिए एंटीबायोटिक विकल्प रैंक नहीं किए जा सकते।',
      regulatoryFilteredCount,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired,
      immAloneInadequate,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  if ((diagnosis.suspectedPathogen === 'yeast_fungi' || diagnosis.suspectedPathogen === 'fungal_yeast') && diagnosis.isLabConfirmed) {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'no_antibiotic_indicated',
      summaryEn: 'Fungal / yeast mastitis confirmed by culture. Antibacterial antibiotics are INEFFECTIVE and may worsen fungal mastitis.',
      summaryHi: 'कल्चर में फफूंद / यीस्ट की पुष्टि हुई है। एंटीबायोटिक दवाएं अप्रभावी हैं और स्थिति बिगाड़ सकती हैं।',
      recommendations: [],
      whyNotTwoChoicesEn: 'Fungal mastitis does not respond to antibacterial agents.',
      whyNotTwoChoicesHi: 'फफूंद थनैला पर एंटीबायोटिक दवाएं कार्य नहीं करतीं।',
      regulatoryFilteredCount,
      complianceCheckedAt: complianceAudit.checkedAt,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
      supportiveCareEn,
      supportiveCareHi,
      excludedMedicines: excluded,
      emergencyWarningsEn,
      emergencyWarningsHi,
      systemicSupportRequired,
      immAloneInadequate,
      farmerGuidanceEn,
      farmerGuidanceHi,
      verifyLabelMessageRequired: true,
    };
  }

  const eligible = [];

  for (const med of allMeds) {
    if (!med.isAntibiotic) continue;

    // STRICT eligibility gate: blocks BOTH prohibited AND unverified/inactive medicines!
    if (!isMedicineEligibleForAutoRecommendation(med, regulatoryRules)) {
      continue;
    }

    // Species eligibility check
    if (Array.isArray(med.speciesEligibility) && !med.speciesEligibility.includes(animal.species)) {
      continue;
    }

    // Hard block: laboratory resistance
    if (culturePerformed && medicineMatchesList(med, labResistantList)) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'resistant',
        detailEn: 'Excluded: reported RESISTANT on laboratory culture & sensitivity testing.',
        detailHi: 'बहिष्कृत: प्रयोगशाला कल्चर व सेंसिटिविटी रिपोर्ट में प्रतिरोधी (Resistant) पाया गया।',
      });
      continue;
    }

    if (diagnosis.isLabConfirmed && diagnosis.suspectedPathogen === 'mycoplasma' && !med.spectrum?.mycoplasma) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'mycoplasma_intrinsic',
        detailEn: 'Excluded: poor/absent activity against Mycoplasma spp.',
        detailHi: 'बहिष्कृत: माइकोप्लाज्मा के विरुद्ध अप्रभावी।',
      });
      continue;
    }

    const prior = hadPreviousAntibiotics
      ? analyzePriorUsage(med, previousAntibiotics)
      : { used: false, failed: false, partial: false, shortCourse: false, days: null };

    if (prior.failed && !(culturePerformed && medicineMatchesList(med, labSensitiveList))) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'failed_prior_treatment',
        detailEn: prior.shortCourse
          ? `Excluded without culture: previously used for a short duration (${prior.days} day(s)) with poor response.`
          : `Excluded: previously used${prior.days ? ` (${prior.days} days)` : ''} with poor response (${String(prior.outcome || '').replace('_', ' ')}).`,
        detailHi: prior.shortCourse
          ? `बिना कल्चर बहिष्कृत: पहले कम अवधि (${prior.days} दिन) उपयोग हुआ और परिणाम खराब रहा।`
          : `बहिष्कृत: पहले उपयोग${prior.days ? ` (${prior.days} दिन)` : ''} के बाद भी सुधार नहीं हुआ।`,
      });
      continue;
    }

    let match = 'untested';
    let score = 0;
    let reasonEn = '';
    let reasonHi = '';

    if (culturePerformed && labSensitiveList.length > 0) {
      if (medicineMatchesList(med, labSensitiveList)) {
        match = 'sensitive';
        score += 100;
        reasonEn = 'Matched as SENSITIVE on the animal’s individual culture & sensitivity report.';
        reasonHi = 'पशु की व्यक्तिगत कल्चर व सेंसिटिविटी रिपोर्ट में संवेदनशील (Sensitive) पाया गया।';
        if (prior.failed) {
          score -= 30;
          reasonEn += ' Prior poor response noted — verify dose, route, duration, and fibrosis.';
          reasonHi += ' पहले भी खराब परिणाम दर्ज है — खुराक, मार्ग, अवधि व फाइब्रोसिस की समीक्षा करें।';
        } else if (prior.partial) {
          score -= 10;
          reasonEn += ' Prior partial improvement noted; confirm adequate duration.';
          reasonHi += ' पहले आंशिक सुधार हुआ था; उचित अवधि सुनिश्चित करें।';
        }
      } else if (medicineMatchesList(med, labIntermediateList)) {
        match = 'intermediate';
        score += 15;
        reasonEn = 'INTERMEDIATE on culture report — consider only if no fully sensitive compliant option exists.';
        reasonHi = 'कल्चर रिपोर्ट में मध्यम (Intermediate) — केवल तभी विचार करें जब कोई पूर्ण संवेदनशील विकल्प उपलब्ध न हो।';
      } else {
        continue;
      }
    } else if (culturePerformed && labSensitiveList.length === 0 && labResistantList.length > 0) {
      continue;
    } else {
      // Haryana buffalo neomycin resistance rule — applied ONLY for Haryana buffaloes!
      if (
        (med.id === 'neomycin' || med.id === 'neomycin_prednisolone_combo') &&
        animal.species === 'buffalo' &&
        (diagnosis.state || 'Haryana') === 'Haryana'
      ) {
        excluded.push({
          medicineId: med.id,
          medicineName: med.nameEn,
          medicineNameHi: med.nameHi,
          reason: 'failed_prior_treatment',
          detailEn:
            'Not prioritized empirically in Haryana buffaloes due to 76.36% neomycin resistance reported in ICAR IJAnS 2024 (PARTIAL_ABSTRACT). Confirm culture sensitivity first.',
          detailHi:
            'हरियाणा भैंस अध्ययन (ICAR IJAnS 2024) में 76.36% नियोमाइसिन प्रतिरोध के कारण अनुमान के आधार पर प्राथमिक नहीं। पहले कल्चर कराएं।',
        });
        continue;
      }

      if (isColiformPathogen(diagnosis.suspectedPathogen)) {
        if (!med.spectrum?.coliforms) continue;
        score += 20;
        reasonEn = 'Provisional spectrum coverage includes Gram-negative coliforms; confirm by culture & sensitivity.';
        reasonHi = 'अस्थायी स्पेक्ट्रम में ग्राम-नेगेटिव कोलीफॉर्म शामिल; कल्चर व सेंसिटिविटी से पुष्टि आवश्यक।';
      } else if (isGramPositivePathogen(diagnosis.suspectedPathogen)) {
        if (!med.spectrum?.gramPositive) continue;
        score += 20;
        reasonEn = 'Provisional spectrum includes Gram-positive cocci; confirm with culture due to variable regional resistance.';
        reasonHi = 'अस्थायी स्पेक्ट्रम में ग्राम-पॉजिटिव शामिल; क्षेत्रीय प्रतिरोध भिन्न होने से कल्चर से पुष्टि करें।';
      } else {
        continue;
      }
      if (prior.partial) {
        score -= 8;
        reasonEn += ' Prior partial improvement noted — confirm culture sensitivity.';
        reasonHi += ' पहले आंशिक सुधार हुआ था — कल्चर सेंसिटिविटी से पुष्टि करें।';
      }
    }

    // Do NOT blindly treat regional sensitivity as automatic permission!
    if (med.id === 'amoxicillin_cloxacillin' && animal.species === 'cow') score += 4;
    if (med.id === 'gentamicin') score += 4;
    if (med.id === 'penicillin_g' && match === 'untested') score -= 12;
    if (med.id === 'neomycin' && match === 'untested') score -= 10;
    if (med.id === 'streptomycin' && match === 'untested') score -= 10;
    if (med.medicineClass === 'fluoroquinolone' || med.medicineClass === 'cephalosporin_3g') {
      if (!diagnosis.isSystemicIllness && match === 'untested') {
        score -= 15;
      } else if (match === 'sensitive') {
        score += 5;
      }
    }
    if (diagnosis.isSystemicIllness && (med.routes || []).includes('injectable')) {
      score += 6;
    }

    eligible.push({ med, match, score, reasonEn, reasonHi });
  }

  eligible.sort((a, b) => b.score - a.score);

  // Custom sensitive entries: MUST pass compliance filter on name & active ingredients!
  const customSensitiveCandidates = [];
  if (culturePerformed && eligible.length < 2) {
    for (const entry of labSensitiveList) {
      if (!String(entry).startsWith('custom:')) continue;
      const cleanName = String(entry).slice(7).trim();
      if (!cleanName) continue;
      const rule = checkRegulatoryRestriction(cleanName, cleanName, [cleanName], regulatoryRules);
      if (rule) continue;
      const isAlsoResistant = labResistantList.some((r) => normalizeToken(r) === cleanName.toLowerCase());
      if (isAlsoResistant) continue;

      customSensitiveCandidates.push({
        medicineId: entry,
        medicineName: cleanName,
        medicineNameHi: cleanName,
        brand: cleanName,
        formulation: null,
        activeIngredients: [cleanName],
        rank: eligible.length + customSensitiveCandidates.length === 0 ? 'top_choice' : 'second_choice',
        rationaleEn: 'Custom laboratory-entered antibiotic reported as SENSITIVE. Verify Indian regulatory approval and active ingredients on product label.',
        rationaleHi: 'प्रयोगशाला रिपोर्ट में संवेदनशील दर्ज कस्टम एंटीबायोटिक। भारतीय नियामक अनुमोदन व सक्रिय घटक सत्यापित करें।',
        organismCoverageEn: 'Per attached laboratory antibiogram.',
        organismCoverageHi: 'संलग्न प्रयोगशाला एंटीबायोग्राम के अनुसार।',
        cultureSensitivityMatch: 'sensitive',
        route: diagnosis.isSystemicIllness ? 'injectable' : 'intramammary',
        doseAndDurationEn: VERIFY_PRODUCT_MSG_EN,
        doseAndDurationHi: VERIFY_PRODUCT_MSG_HI,
        doseVerified: false,
        contraindicationsEn: VERIFY_PRODUCT_MSG_EN,
        contraindicationsHi: VERIFY_PRODUCT_MSG_HI,
        milkWithdrawalEn: VERIFY_PRODUCT_MSG_EN,
        milkWithdrawalHi: VERIFY_PRODUCT_MSG_HI,
        meatWithdrawalEn: VERIFY_PRODUCT_MSG_EN,
        meatWithdrawalHi: VERIFY_PRODUCT_MSG_HI,
        milkWithdrawalVerified: false,
        meatWithdrawalVerified: false,
        cautionsEn: ['Custom entry: verify S.O. 3224(E) and current Indian veterinary regulations before use.'],
        cautionsHi: ['कस्टम प्रविष्टि: उपयोग से पहले S.O. 3224(E) व वर्तमान भारतीय नियमों की पुष्टि करें।'],
        sourceIds: ['india_svtg', 'gazette_so_3224e'],
      });
      if (eligible.length + customSensitiveCandidates.length >= 2) break;
    }
  }

  const finalCandidates = [];
  const onlyIntermediate = eligible.length > 0 && eligible.every((e) => e.match === 'intermediate');
  const maxToReturn = onlyIntermediate ? 1 : 2;

  for (const item of eligible) {
    if (finalCandidates.length >= maxToReturn) break;
    if (item.match === 'untested' && item.score < 10) continue;
    finalCandidates.push(
      buildCandidate(
        item.med,
        finalCandidates.length === 0 ? 'top_choice' : 'second_choice',
        item.match,
        animal,
        diagnosis,
        item.reasonEn,
        item.reasonHi
      )
    );
  }
  for (const custom of customSensitiveCandidates) {
    if (finalCandidates.length >= 2) break;
    custom.rank = finalCandidates.length === 0 ? 'top_choice' : 'second_choice';
    finalCandidates.push(custom);
  }

  // Record prior non-prohibited failed antibiotics in excluded list (NEVER prohibited names!)
  if (hadPreviousAntibiotics) {
    for (const prev of previousAntibiotics) {
      const priorMed = getMedicineById(prev.medicineId);
      const isProhibited =
        (priorMed && complianceAudit.restrictedIds.has(priorMed.id)) ||
        Boolean(
          checkRegulatoryRestriction(
            prev.medicineId,
            prev.customMedicineName || '',
            prev.activeIngredients || '',
            regulatoryRules
          )
        );
      if (isProhibited) continue;
      if (priorMed && !priorMed.isAntibiotic) continue;
      if (prev.outcome === 'no_improvement' || prev.outcome === 'worsened' || prev.outcome === 'relapsed') {
        const alreadyListed = excluded.some((e) => e.medicineId === prev.medicineId);
        if (!alreadyListed) {
          excluded.push({
            medicineId: prev.medicineId,
            medicineName: prev.customMedicineName || formatMedicineName(prev.medicineId, 'en'),
            medicineNameHi: prev.customMedicineName || formatMedicineName(prev.medicineId, 'hi'),
            reason: 'failed_prior_treatment',
            detailEn: `Prior outcome recorded as "${String(prev.outcome).replace('_', ' ')}"${prev.durationDays ? ` (${prev.durationDays} days)` : ''}. Do not repeat blindly without culture confirmation.`,
            detailHi: `पिछला परिणाम "${prev.outcome}"${prev.durationDays ? ` (${prev.durationDays} दिन)` : ''} दर्ज है। कल्चर पुष्टि के बिना दोबारा उपयोग न करें।`,
          });
        }
      }
    }
  }

  let whyNotTwoChoicesEn = null;
  let whyNotTwoChoicesHi = null;

  if (finalCandidates.length === 1) {
    whyNotTwoChoicesEn = culturePerformed
      ? 'Only one eligible, compliant antibiotic matched your culture report. A second choice was intentionally not invented.'
      : 'Only one provisional eligible option met clinical, species, and prior-treatment criteria pending culture.';
    whyNotTwoChoicesHi = culturePerformed
      ? 'कल्चर रिपोर्ट व नियामक जांच के बाद केवल एक ही योग्य विकल्प मिला। दूसरा विकल्प अनुमान से नहीं जोड़ा गया।'
      : 'कल्चर रिपोर्ट आने तक केवल एक ही योग्य अस्थायी विकल्प समर्थित है।';
  } else if (finalCandidates.length === 0) {
    whyNotTwoChoicesEn =
      regulatoryFilteredCount > 0
        ? 'No compliant antibiotic choices remained after applying resistance, prior-treatment, and Indian regulatory/verification filters. Obtain updated culture & sensitivity and consult the veterinarian.'
        : 'Insufficient culture-confirmed or verified eligible options to propose two choices. Perform aseptic milk culture & sensitivity first.';
    whyNotTwoChoicesHi =
      regulatoryFilteredCount > 0
        ? 'प्रतिरोध, पिछले उपचार और भारतीय नियामक/सत्यापन नियमों के बाद कोई योग्य एंटीबायोटिक विकल्प शेष नहीं बचा।'
        : 'दो सुरक्षित विकल्प सुझाने के लिए पर्याप्त प्रमाण उपलब्ध नहीं हैं। पहले कल्चर व सेंसिटिविटी टेस्ट कराएं।';
  }

  let recommendationStatus = 'insufficient_evidence';
  let summaryEn = '';
  let summaryHi = '';

  if (finalCandidates.length === 0) {
    summaryEn = 'No reliable verified, compliant antibiotic decision-support option is available from the entered data.';
    summaryHi = 'दर्ज जानकारी से कोई विश्वसनीय, सत्यापित व नियम-संगत एंटीबायोटिक विकल्प उपलब्ध नहीं है।';
  } else if (finalCandidates.some((c) => c.cultureSensitivityMatch === 'sensitive')) {
    recommendationStatus = 'lab_guided';
    summaryEn = `Culture-guided decision-support option(s) (${finalCandidates.length}) — NOT prescriptions. Resistant, unverified, and prohibited medicines were excluded.`;
    summaryHi = `कल्चर-आधारित निर्णय-सहायता विकल्प (${finalCandidates.length}) — ये नुस्खा नहीं हैं। प्रतिरोधी, असत्यापित व प्रतिबंधित दवाएं हटा दी गई हैं।`;
  } else if (diagnosis.resultStatus === 'CULTURE PENDING') {
    recommendationStatus = 'culture_pending_provisional';
    summaryEn = `Provisional option(s) (${finalCandidates.length}) while CULTURE IS PENDING — NOT prescriptions. Update the saved case once laboratory results arrive.`;
    summaryHi = `कल्चर रिपोर्ट लंबित होने तक अस्थायी विकल्प (${finalCandidates.length}) — रिपोर्ट आते ही केस अपडेट करें।`;
  } else {
    recommendationStatus = 'provisional_expert_review';
    summaryEn = `Provisional decision-support option(s) (${finalCandidates.length}) pending culture & sensitivity — NOT prescriptions. Verify label, dose, and withdrawal period with attending veterinarian.`;
    summaryHi = `कल्चर आने तक अस्थायी निर्णय-सहायता विकल्प (${finalCandidates.length}) — पशु चिकित्सक से लेबल, खुराक व विड्रॉल अवधि सत्यापित करें।`;
  }

  return {
    hasAntibioticRecommendation: finalCandidates.length > 0,
    recommendationStatus,
    summaryEn,
    summaryHi,
    recommendations: finalCandidates,
    whyNotTwoChoicesEn,
    whyNotTwoChoicesHi,
    regulatoryFilteredCount,
    unverifiedCount: complianceAudit.unverifiedCount,
    complianceCheckedAt: complianceAudit.checkedAt,
    adjunctiveConsiderationsEn: adjunctiveEn,
    adjunctiveConsiderationsHi: adjunctiveHi,
    supportiveCareEn,
    supportiveCareHi,
    excludedMedicines: excluded,
    emergencyWarningsEn,
    emergencyWarningsHi,
    systemicSupportRequired,
    immAloneInadequate,
    farmerGuidanceEn,
    farmerGuidanceHi,
    verifyLabelMessageRequired: true,
  };
}
