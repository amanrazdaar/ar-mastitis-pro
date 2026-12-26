import {
  MEDICINES,
  VERIFY_PRODUCT_MSG_EN,
  VERIFY_PRODUCT_MSG_HI,
  formatMedicineName,
  getMedicineById,
} from '../data/medicines.js';
import {
  checkRegulatoryRestriction,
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
  const medNameLower = med.nameEn.toLowerCase();
  const activesLower = (med.activeIngredients || []).map((a) => a.toLowerCase());

  return list.some((entry) => {
    const clean = normalizeToken(entry);
    if (!clean) return false;
    if (String(entry).toLowerCase() === medIdLower) return true;
    if (medNameLower === clean || medNameLower.includes(clean)) return true;
    return activesLower.some((act) => act.includes(clean) || clean.includes(act));
  });
}

function analyzePriorUsage(med, previous) {
  const hits = (previous || []).filter((p) => {
    if (p.medicineId === med.id) return true;
    if (p.customMedicineName) {
      const clean = p.customMedicineName.toLowerCase();
      if (
        med.nameEn.toLowerCase().includes(clean) ||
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
  if ((diagnosis.isSystemicIllness || diagnosis.isEmergency) && med.routes.includes('injectable')) {
    return 'injectable';
  }
  if (med.routes.includes('intramammary')) return 'intramammary';
  return med.routes[0] || 'other';
}

function buildCandidate(med, rank, match, animal, diagnosis, rationaleEn, rationaleHi) {
  const cautionsEn = [];
  const cautionsHi = [];

  if (med.regionalResistanceWarning) {
    if (
      !med.regionalResistanceWarning.species ||
      med.regionalResistanceWarning.species === 'both' ||
      med.regionalResistanceWarning.species === animal.species
    ) {
      cautionsEn.push(med.regionalResistanceWarning.warningEn);
      cautionsHi.push(med.regionalResistanceWarning.warningHi);
    }
  }
  if (med.regulatoryNoteEn) cautionsEn.push(med.regulatoryNoteEn);
  if (med.regulatoryNoteHi) cautionsHi.push(med.regulatoryNoteHi);
  if (diagnosis.isEmergency || diagnosis.isSystemicIllness) {
    cautionsEn.push(
      'Systemic/emergency case: intramammary treatment alone is NOT sufficient. Supportive IV fluids, anti-inflammatory care, and veterinary evaluation are required.'
    );
    cautionsHi.push(
      'सिस्टमिक/आपातकालीन मामला: केवल इंट्रामैमरी ट्यूब पर्याप्त नहीं है। IV फ्लूइड, सूजन-रोधी उपचार व पशु चिकित्सकीय मूल्यांकन आवश्यक है।'
    );
  }
  if (animal.lactationStatus === 'dry') {
    cautionsEn.push('Dry-period animal: confirm dry-cow formulation approval and expected calving withdrawal.');
    cautionsHi.push('शुष्क अवधि (ड्राई पीरियड): ड्राई-काउ उत्पाद अनुमोदन और ब्याने तक की विड्रॉल अवधि सत्यापित करें।');
  }
  if (match === 'untested') {
    cautionsEn.push('Not confirmed by individual animal culture/sensitivity. Collect an aseptic sample prior to initiating therapy.');
    cautionsHi.push('पशु के व्यक्तिगत कल्चर/सेंसिटिविटी से पुष्ट नहीं। उपचार से पहले स्वच्छ दूध नमूना लें।');
  }

  return {
    medicineId: med.id,
    medicineName: med.nameEn,
    medicineNameHi: med.nameHi,
    activeIngredients: med.activeIngredients,
    rank,
    rationaleEn,
    rationaleHi,
    organismCoverageEn: med.spectrum.notesEn,
    organismCoverageHi: med.spectrum.notesHi,
    cultureSensitivityMatch: match,
    route: choosePreferredRoute(med, diagnosis),
    doseAndDurationEn: med.verifiedProductDoseAndDuration || VERIFY_PRODUCT_MSG_EN,
    doseAndDurationHi: med.verifiedProductDoseAndDuration || VERIFY_PRODUCT_MSG_HI,
    doseVerified: Boolean(med.verifiedProductDoseAndDuration),
    contraindicationsEn: med.contraindicationsEn,
    contraindicationsHi: med.contraindicationsHi,
    milkWithdrawalEn: med.verifiedMilkWithdrawal || VERIFY_PRODUCT_MSG_EN,
    milkWithdrawalHi: med.verifiedMilkWithdrawal || VERIFY_PRODUCT_MSG_HI,
    meatWithdrawalEn: med.verifiedMeatWithdrawal || VERIFY_PRODUCT_MSG_EN,
    meatWithdrawalHi: med.verifiedMeatWithdrawal || VERIFY_PRODUCT_MSG_HI,
    cautionsEn,
    cautionsHi,
    sourceIds: med.sourceIds,
  };
}

export function runTreatmentEngine(input) {
  const animal = input.animal || { species: 'cow' };
  const diagnosis = input.diagnosis;
  const hadPreviousAntibiotics = Boolean(input.hadPreviousAntibiotics);
  const previousAntibiotics = Array.isArray(input.previousAntibiotics) ? input.previousAntibiotics : [];
  const culture = input.culture || { performed: false };
  const regulatoryRules = Array.isArray(input.regulatoryRules) ? input.regulatoryRules : [];

  // Mandatory: Recheck regulatory compliance across the medicine DB every run!
  const complianceAudit = recheckDatabaseCompliance(MEDICINES, regulatoryRules);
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

  const systemicSupportRequired = diagnosis.isEmergency || diagnosis.isSystemicIllness;
  const immAloneInadequate = diagnosis.isEmergency || diagnosis.isSystemicIllness;

  if (diagnosis.isEmergency) {
    emergencyWarningsEn.push(
      'EMERGENCY: Severe systemic/toxic or gangrenous mastitis signs detected. Immediate on-site veterinary intervention is urgent.'
    );
    emergencyWarningsEn.push(
      'Intramammary antibiotic treatment ALONE is INADEQUATE and must not delay stabilization (IV fluids, electrolytes, anti-inflammatory care, frequent gentle stripping).'
    );
    emergencyWarningsHi.push(
      'आपातकाल: गंभीर टॉक्सिक या गैंग्रीनस थनैला के लक्षण मिले हैं। तत्काल पशु चिकित्सक को बुलाना अति आवश्यक है।'
    );
    emergencyWarningsHi.push(
      'केवल इंट्रामैमरी ट्यूब उपचार पूरी तरह अपर्याप्त है। तुरंत सहायक देखभाल (IV फ्लूइड, इलेक्ट्रोलाइट्स, सूजन-रोधी उपचार व बार-बार थन खाली करना) जरूरी है।'
    );
    adjunctiveEn.push(
      'Veterinarian to assess urgent IV fluids/electrolytes, systemic anti-inflammatory/analgesic (e.g., NSAID per vet label), and frequent quarter stripping.'
    );
    adjunctiveHi.push(
      'पशु चिकित्सक द्वारा तुरंत IV फ्लूइड/इलेक्ट्रोलाइट्स, सूजन व दर्द-रोधी (NSAID) और बार-बार थन खाली करने का मूल्यांकन आवश्यक है।'
    );
  } else if (diagnosis.isSystemicIllness) {
    emergencyWarningsEn.push(
      'Systemic illness signs present (fever / appetite change / weakness). Intramammary treatment alone may be inadequate — prompt veterinary assessment recommended.'
    );
    emergencyWarningsHi.push(
      'शारीरिक बीमारी के लक्षण (बुखार / भूख कम / कमजोरी) मौजूद हैं। केवल इंट्रामैमरी ट्यूब अपर्याप्त हो सकती है — शीघ्र पशु चिकित्सक जांच कराएं।'
    );
  }

  // Non-antibiotic classification note (Prednisolone & NSAIDs)
  excluded.push({
    medicineId: 'prednisolone',
    medicineName: 'Prednisolone (Steroid)',
    medicineNameHi: 'प्रेडनिसोलोन (स्टेरॉइड)',
    reason: 'non_antibiotic_alone',
    detailEn:
      'Corticosteroid / anti-inflammatory ONLY — NOT an antibiotic. Must never be ranked or recommended as an antibacterial treatment alone.',
    detailHi:
      'केवल कॉर्टिकोस्टेरॉइड / सूजन-रोधी दवा — एंटीबायोटिक नहीं है। इसे अकेले जीवाणु उपचार के रूप में कभी अनुशंसित नहीं किया जाता।',
  });
  adjunctiveEn.push(
    'Anti-inflammatory medicines (NSAIDs such as meloxicam/flunixin/ketoprofen) and steroids (prednisolone/dexamethasone) are NOT antibiotics. Any supportive use must be decided by the attending veterinarian based on hydration, pregnancy status, and severity.'
  );
  adjunctiveHi.push(
    'सूजन-रोधी दवाएं (NSAIDs जैसे मेलोक्सिकैम/फ्लुनिक्सिन/कीटोप्रोफेन) और स्टेरॉइड (प्रेडनिसोलोन/डेक्सामेथासोन) एंटीबायोटिक नहीं हैं। इनका सहायक उपयोग पशु चिकित्सक द्वारा ही तय किया जाए।'
  );

  const labSensitiveList = culture.performed ? culture.sensitiveAntibiotics || [] : [];
  const labResistantList = culture.performed ? culture.resistantAntibiotics || [] : [];
  const labIntermediateList = culture.performed ? culture.intermediateAntibiotics || [] : [];

  // Count regulatory-filtered sensitive entries WITHOUT revealing prohibited names in the recommendation UI!
  for (const med of MEDICINES) {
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
      summaryEn:
        'Chronic structural udder fibrosis detected without active infection signs. Routine antibiotic therapy is NOT recommended — verify with CMT/SCC and culture first.',
      summaryHi:
        'सक्रिय संक्रमण के लक्षणों के बिना स्थायी थन फाइब्रोसिस मिला है। नियमित एंटीबायोटिक अनुशंसित नहीं है — पहले CMT/SCC और कल्चर से पुष्टि करें।',
      recommendations: [],
      whyNotTwoChoicesEn:
        'No antibacterial choices are listed because fibrosis represents permanent scar tissue rather than a confirmed active bacterial infection.',
      whyNotTwoChoicesHi:
        'कोई जीवाणुरोधी विकल्प नहीं दिया गया क्योंकि फाइब्रोसिस सक्रिय जीवाणु संक्रमण नहीं बल्कि स्थायी ऊतक क्षति है।',
      regulatoryFilteredCount,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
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
      summaryEn:
        'Insufficient evidence for antibiotic recommendation. Confirm subclinical mastitis with CMT or SCC and obtain milk culture before considering treatment.',
      summaryHi:
        'एंटीबायोटिक अनुशंसा के लिए पर्याप्त प्रमाण नहीं हैं। उपचार पर विचार करने से पहले CMT या SCC तथा मिल्क कल्चर से पुष्टि करें।',
      recommendations: [],
      whyNotTwoChoicesEn:
        'Subclinical mastitis cannot be treated blindly without CMT/SCC confirmation and culture/sensitivity testing.',
      whyNotTwoChoicesHi:
        'CMT/SCC पुष्टि और कल्चर/सेंसिटिविटी जांच के बिना सबक्लीनिकल थनैला के लिए दवा विकल्प नहीं बनाए जाते।',
      regulatoryFilteredCount,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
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
      summaryEn:
        'Laboratory culture showed NO bacterial growth. Do NOT force blind antibiotic recommendations — investigate prior antibiotic masking, Mycoplasma, fungal/yeast infection, or repeat aseptic sampling.',
      summaryHi:
        'प्रयोगशाला कल्चर में कोई जीवाणु वृद्धि नहीं हुई। अंधे एंटीबायोटिक सुझाव न दें — पिछली दवा का असर, माइकोप्लाज्मा, फफूंद या दोबारा स्वच्छ नमूना जांच पर विचार करें।',
      recommendations: [],
      whyNotTwoChoicesEn:
        'No bacterial pathogen was isolated on culture, so antibiotic choices cannot be safely ranked.',
      whyNotTwoChoicesHi:
        'कल्चर में कोई जीवाणु नहीं मिला, इसलिए एंटीबायोटिक विकल्प सुरक्षित रूप से रैंक नहीं किए जा सकते।',
      regulatoryFilteredCount,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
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

  if (diagnosis.suspectedPathogen === 'fungal_yeast' && diagnosis.isLabConfirmed) {
    return {
      hasAntibioticRecommendation: false,
      recommendationStatus: 'no_antibiotic_indicated',
      summaryEn:
        'Fungal / yeast (e.g., Candida spp.) mastitis confirmed by culture. Antibacterial antibiotics are INEFFECTIVE and may worsen fungal mastitis. Consult veterinarian for supportive management.',
      summaryHi:
        'कल्चर में फफूंद / यीस्ट (जैसे कैंडिडा) की पुष्टि हुई है। एंटीबायोटिक दवाएं इस पर अप्रभावी हैं और स्थिति बिगाड़ सकती हैं। पशु चिकित्सक से सहायक प्रबंधन पर परामर्श लें।',
      recommendations: [],
      whyNotTwoChoicesEn:
        'Fungal mastitis does not respond to antibacterial agents, so zero antibiotic options are offered.',
      whyNotTwoChoicesHi:
        'फफूंद थनैला पर एंटीबायोटिक दवाएं कार्य नहीं करतीं, इसलिए कोई जीवाणुरोधी विकल्प नहीं दिया गया।',
      regulatoryFilteredCount,
      adjunctiveConsiderationsEn: adjunctiveEn,
      adjunctiveConsiderationsHi: adjunctiveHi,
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

  for (const med of MEDICINES) {
    if (!med.isAntibiotic) continue;

    // Rule 9: STRICT compliance gate (never push prohibited drug or print its name in recommendations/excluded!)
    if (complianceAudit.restrictedIds.has(med.id)) {
      continue;
    }

    // Rule 2: Culture resistance (hard block!)
    if (culture.performed && medicineMatchesList(med, labResistantList)) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'resistant',
        detailEn: 'Excluded: reported RESISTANT on laboratory culture & sensitivity testing.',
        detailHi: 'बहिष्कृत: प्रयोगशाला कल्चर एवं सेंसिटिविटी रिपोर्ट में प्रतिरोधी (Resistant) पाया गया।',
      });
      continue;
    }

    if (diagnosis.isLabConfirmed && diagnosis.suspectedPathogen === 'mycoplasma' && !med.spectrum.mycoplasma) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'mycoplasma_intrinsic',
        detailEn: 'Excluded: poor/absent activity against Mycoplasma spp. (cell-wall-less organism).',
        detailHi: 'बहिष्कृत: माइकोप्लाज्मा के विरुद्ध अप्रभावी।',
      });
      continue;
    }

    // Rule 3: Analyze previous medicines, duration, and improvement/failure outcome!
    const prior = hadPreviousAntibiotics ? analyzePriorUsage(med, previousAntibiotics) : { used: false, failed: false, partial: false, shortCourse: false, days: null };
    if (prior.failed && !(culture.performed && medicineMatchesList(med, labSensitiveList))) {
      excluded.push({
        medicineId: med.id,
        medicineName: med.nameEn,
        medicineNameHi: med.nameHi,
        reason: 'failed_prior_treatment',
        detailEn: prior.shortCourse
          ? `Excluded without culture: previously used for a short duration (${prior.days} day(s)) with poor response (${prior.outcome.replace('_', ' ')}). Evaluate compliance/culture first.`
          : `Excluded: previously used${prior.days ? ` (${prior.days} days)` : ''} with poor response (${prior.outcome.replace('_', ' ')}). Do not repeat blindly without new sensitivity confirmation.`,
        detailHi: prior.shortCourse
          ? `बिना कल्चर बहिष्कृत: पहले कम अवधि (${prior.days} दिन) उपयोग हुआ और परिणाम खराब रहा। पहले कल्चर जांच करें।`
          : `बहिष्कृत: पहले उपयोग${prior.days ? ` (${prior.days} दिन)` : ''} के बाद भी सुधार नहीं हुआ। नई सेंसिटिविटी पुष्टि के बिना न दोहराएं।`,
      });
      continue;
    }

    let match = 'untested';
    let score = 0;
    let reasonEn = '';
    let reasonHi = '';

    if (culture.performed && labSensitiveList.length > 0) {
      if (medicineMatchesList(med, labSensitiveList)) {
        match = 'sensitive';
        score += 100;
        reasonEn = 'Matched as SENSITIVE on the animal’s individual culture & sensitivity report.';
        reasonHi = 'पशु की व्यक्तिगत कल्चर व सेंसिटिविटी रिपोर्ट में संवेदनशील (Sensitive) पाया गया।';
        if (prior.failed) {
          score -= 30;
          reasonEn += prior.shortCourse
            ? ` Note: prior course was short (${prior.days} day(s)) — verify full approved course, route, and udder penetration.`
            : ` Note: previously used with poor response — verify product dose, route, duration, and fibrosis.`;
          reasonHi += prior.shortCourse
            ? ` नोट: पिछला कोर्स छोटा (${prior.days} दिन) था — पूर्ण अवधि व मार्ग की समीक्षा करें।`
            : ` नोट: पहले भी उपयोग हुआ था — खुराक, मार्ग, अवधि व फाइब्रोसिस की समीक्षा करें।`;
        } else if (prior.partial) {
          score -= 10;
          reasonEn += ' Prior partial improvement noted; confirm adequate duration and dosing.';
          reasonHi += ' पहले आंशिक सुधार हुआ था; उचित अवधि व खुराक सुनिश्चित करें।';
        }
      } else if (medicineMatchesList(med, labIntermediateList)) {
        match = 'intermediate';
        score += 15;
        reasonEn = 'INTERMEDIATE on culture report — consider only if no fully sensitive compliant option is available.';
        reasonHi = 'कल्चर रिपोर्ट में मध्यम (Intermediate) — केवल तभी विचार करें जब कोई पूर्ण संवेदनशील विकल्प उपलब्ध न हो।';
      } else {
        continue;
      }
    } else if (culture.performed && labSensitiveList.length === 0 && labResistantList.length > 0) {
      continue;
    } else {
      if ((med.id === 'neomycin' || med.id === 'neomycin_prednisolone_combo') && animal.species === 'buffalo') {
        excluded.push({
          medicineId: med.id,
          medicineName: med.nameEn,
          medicineNameHi: med.nameHi,
          reason: 'failed_prior_treatment',
          detailEn:
            'Not prioritized empirically in buffaloes due to 76.36% neomycin resistance reported in Haryana buffalo study (ICAR IJAnS 2024). Confirm culture sensitivity first.',
          detailHi:
            'हरियाणा भैंस अध्ययन (ICAR IJAnS 2024) में 76.36% नियोमाइसिन प्रतिरोध के कारण भैंस में अनुमान के आधार पर प्राथमिक नहीं। पहले कल्चर कराएं।',
        });
        continue;
      }

      if (
        diagnosis.suspectedPathogen === 'e_coli' ||
        diagnosis.suspectedPathogen === 'klebsiella' ||
        diagnosis.suspectedPathogen === 'other_coliforms'
      ) {
        if (!med.spectrum.coliforms) continue;
        score += 20;
        reasonEn = 'Provisional spectrum coverage includes Gram-negative coliforms; MUST be confirmed by culture & sensitivity.';
        reasonHi = 'अस्थायी स्पेक्ट्रम में ग्राम-नेगेटिव कोलीफॉर्म शामिल; कल्चर व सेंसिटिविटी से पुष्टि अनिवार्य।';
      } else if (diagnosis.suspectedPathogen === 'staphylococcus' || diagnosis.suspectedPathogen === 'streptococcus') {
        if (!med.spectrum.gramPositive) continue;
        score += 20;
        reasonEn = 'Provisional spectrum includes Gram-positive cocci; confirm with culture due to high regional MDR in Haryana.';
        reasonHi = 'अस्थायी स्पेक्ट्रम में ग्राम-पॉजिटिव शामिल; हरियाणा में उच्च बहु-दवा प्रतिरोध के कारण कल्चर से पुष्टि करें।';
      } else {
        continue;
      }
      if (prior.partial) {
        score -= 8;
        reasonEn += ' Prior partial improvement noted with this active — confirm culture sensitivity.';
        reasonHi += ' पहले आंशिक सुधार हुआ था — कल्चर सेंसिटिविटी से पुष्टि करें।';
      }
    }

    if (med.id === 'gentamicin') score += 8;
    if (med.id === 'amoxicillin_cloxacillin' && animal.species === 'cow' && !diagnosis.isEmergency) score += 6;
    if (med.id === 'penicillin_g' && match === 'untested') score -= 12;
    if (med.id === 'neomycin' && match === 'untested') score -= 10;
    if (med.id === 'streptomycin' && match === 'untested') score -= 10;
    if (med.medicineClass === 'fluoroquinolone' || med.medicineClass === 'cephalosporin_3g') {
      if (!diagnosis.isEmergency && !diagnosis.isSystemicIllness && match === 'untested') {
        score -= 15;
      } else if (match === 'sensitive') {
        score += 5;
      }
    }
    if (diagnosis.isSystemicIllness && med.routes.includes('injectable')) {
      score += 6;
    }

    eligible.push({ med, match, score, reasonEn, reasonHi });
  }

  eligible.sort((a, b) => b.score - a.score);

  // Custom sensitive entries: MUST pass compliance filter on BOTH name and active ingredients!
  const customSensitiveCandidates = [];
  if (culture.performed && eligible.length < 2) {
    for (const entry of labSensitiveList) {
      if (!String(entry).startsWith('custom:')) continue;
      const cleanName = String(entry).slice(7).trim();
      if (!cleanName) continue;
      const rule = checkRegulatoryRestriction(cleanName, cleanName, [cleanName], regulatoryRules);
      if (rule) continue; // already counted in regulatoryFilteredCount — never display!
      const isAlsoResistant = labResistantList.some((r) => normalizeToken(r) === cleanName.toLowerCase());
      if (isAlsoResistant) continue;

      customSensitiveCandidates.push({
        medicineId: entry,
        medicineName: cleanName,
        medicineNameHi: cleanName,
        activeIngredients: [cleanName],
        rank: eligible.length + customSensitiveCandidates.length === 0 ? 'top_choice' : 'second_choice',
        rationaleEn:
          'Custom laboratory-entered antibiotic reported as SENSITIVE on culture & sensitivity. Verify Indian regulatory approval and active ingredients on product label.',
        rationaleHi:
          'प्रयोगशाला रिपोर्ट में संवेदनशील (Sensitive) के रूप में दर्ज कस्टम एंटीबायोटिक। भारतीय नियामक अनुमोदन व उत्पाद लेबल पर सक्रिय घटक सत्यापित करें।',
        organismCoverageEn: 'Per attached laboratory antibiogram.',
        organismCoverageHi: 'संलग्न प्रयोगशाला एंटीबायोग्राम के अनुसार।',
        cultureSensitivityMatch: 'sensitive',
        route: diagnosis.isSystemicIllness ? 'injectable' : 'intramammary',
        doseAndDurationEn: VERIFY_PRODUCT_MSG_EN,
        doseAndDurationHi: VERIFY_PRODUCT_MSG_HI,
        doseVerified: false,
        contraindicationsEn: 'Verify active ingredient safety, species approval, and contraindications on product label.',
        contraindicationsHi: 'उत्पाद लेबल पर सुरक्षा, पशु प्रजाति अनुमोदन व निषेध सत्यापित करें।',
        milkWithdrawalEn: VERIFY_PRODUCT_MSG_EN,
        milkWithdrawalHi: VERIFY_PRODUCT_MSG_HI,
        meatWithdrawalEn: VERIFY_PRODUCT_MSG_EN,
        meatWithdrawalHi: VERIFY_PRODUCT_MSG_HI,
        cautionsEn: ['Custom entry: ensure compliance with S.O. 3224(E) and current Indian veterinary regulations.'],
        cautionsHi: ['कस्टम प्रविष्टि: S.O. 3224(E) व वर्तमान भारतीय पशु चिकित्सा नियमों के अनुपालन की पुष्टि करें।'],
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
      if (isProhibited) {
        continue; // NEVER display prohibited medicine names in recommendation/excluded UI!
      }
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
            detailHi: `पिछला परिणाम "${prev.outcome}"${prev.durationDays ? ` (${prev.durationDays} दिन)` : ''} दर्ज है। कल्चर पुष्टि के बिना दोबारा अंधा उपयोग न करें।`,
          });
        }
      }
    }
  }

  // Explain explicitly whenever fewer than 2 choices are supported!
  let whyNotTwoChoicesEn = null;
  let whyNotTwoChoicesHi = null;

  if (finalCandidates.length === 1) {
    if (culture.performed && labSensitiveList.length > 0) {
      whyNotTwoChoicesEn =
        regulatoryFilteredCount > 0
          ? 'Only one compliant, culture-sensitive antibiotic matched your report after excluding resistant drugs and medicines restricted under current Indian regulations. A second alternative was not invented.'
          : 'Only one eligible antibiotic was reported as sensitive on culture & sensitivity. A second choice was intentionally not invented.';
      whyNotTwoChoicesHi =
        regulatoryFilteredCount > 0
          ? 'प्रतिरोधी व भारतीय नियमों के तहत प्रतिबंधित दवाओं को हटाने के बाद केवल एक ही योग्य, कल्चर-संवेदनशील विकल्प मिला। कोई दूसरा विकल्प कृत्रिम रूप से नहीं जोड़ा गया।'
          : 'कल्चर रिपोर्ट में केवल एक ही योग्य एंटीबायोटिक संवेदनशील दर्ज थी। कोई दूसरा विकल्प अनुमान से नहीं जोड़ा गया।';
    } else if (onlyIntermediate) {
      whyNotTwoChoicesEn =
        'No fully sensitive eligible antibiotic was reported — only one intermediate candidate is noted for veterinary review.';
      whyNotTwoChoicesHi =
        'कोई पूर्ण संवेदनशील योग्य दवा नहीं मिली — केवल एक मध्यम (Intermediate) विकल्प चिकित्सक समीक्षा हेतु दर्शाया गया है।';
    } else {
      whyNotTwoChoicesEn =
        'Only one provisional eligible option met clinical, species, and prior-treatment criteria pending laboratory culture. Do not force an unsupported second option.';
      whyNotTwoChoicesHi =
        'कल्चर रिपोर्ट आने तक लक्षण, प्रजाति व पिछले उपचार के आधार पर केवल एक ही योग्य अस्थायी विकल्प समर्थित है।';
    }
  } else if (finalCandidates.length === 0) {
    if (regulatoryFilteredCount > 0) {
      whyNotTwoChoicesEn =
        'No compliant antibiotic choices remained after applying resistance, prior-treatment, and current Indian veterinary regulatory filters (including active-ingredient checks). Obtain updated culture & sensitivity and consult the attending veterinarian.';
      whyNotTwoChoicesHi =
        'प्रतिरोध, पिछले उपचार और वर्तमान भारतीय नियामक नियमों (सक्रिय घटक जांच सहित) के बाद कोई योग्य एंटीबायोटिक विकल्प शेष नहीं बचा। नया कल्चर व सेंसिटिविटी कराएं और पशु चिकित्सक से परामर्श लें।';
    } else {
      whyNotTwoChoicesEn =
        'Insufficient culture-confirmed or clinically supported eligible options exist to propose two safe choices. Perform aseptic milk culture & antibiotic sensitivity testing first.';
      whyNotTwoChoicesHi =
        'दो सुरक्षित विकल्प सुझाने के लिए पर्याप्त कल्चर या नैदानिक प्रमाण उपलब्ध नहीं हैं। पहले स्वच्छ दूध नमूने का कल्चर व सेंसिटिविटी टेस्ट कराएं।';
    }
  }

  let recommendationStatus = 'insufficient_evidence';
  let summaryEn = '';
  let summaryHi = '';

  if (finalCandidates.length === 0) {
    if (diagnosis.isEmergency) {
      recommendationStatus = 'emergency_vet_first';
      summaryEn =
        'EMERGENCY: No compliant antibiotic option could be ranked automatically. Immediate veterinary stabilization and examination are critical.';
      summaryHi =
        'आपातकाल: कोई नियम-संगत एंटीबायोटिक विकल्प स्वतः रैंक नहीं हो सका। तत्काल पशु चिकित्सकीय स्थिरीकरण व जांच अत्यंत आवश्यक है।';
    } else {
      recommendationStatus = 'insufficient_evidence';
      summaryEn =
        'No reliable compliant antibiotic decision-support option is available from the entered data. Obtain or review culture & sensitivity with the attending veterinarian.';
      summaryHi =
        'दर्ज जानकारी से कोई विश्वसनीय व नियम-संगत एंटीबायोटिक विकल्प उपलब्ध नहीं है। पशु चिकित्सक के साथ कल्चर व सेंसिटिविटी जांचें।';
    }
  } else if (diagnosis.isEmergency) {
    recommendationStatus = 'emergency_vet_first';
    summaryEn =
      'URGENT VETERINARY EMERGENCY: Decision-support option(s) below are NOT prescriptions and are for attending veterinarian evaluation alongside IMMEDIATE systemic stabilization (IV fluids, NSAIDs, stripping).';
    summaryHi =
      'तत्काल पशु चिकित्सा आपातकाल: नीचे दिए गए निर्णय-सहायता विकल्प नुस्खा नहीं हैं — तुरंत सिस्टमिक देखभाल (IV फ्लूइड, सूजन-रोधी, थन खाली करना) अनिवार्य है।';
  } else if (finalCandidates.some((c) => c.cultureSensitivityMatch === 'sensitive')) {
    recommendationStatus = 'lab_guided';
    summaryEn = `Culture-guided decision-support option(s) identified (${finalCandidates.length}) — NOT prescriptions. Resistant and ineligible medicines were automatically excluded. Attending veterinarian must verify exact product dose, duration, and milk/meat withdrawal.`;
    summaryHi = `कल्चर-आधारित निर्णय-सहायता विकल्प (${finalCandidates.length}) मिले — ये नुस्खा नहीं हैं। प्रतिरोधी व अपात्र दवाएं स्वतः हटा दी गई हैं। खुराक, अवधि व विड्रॉल अवधि चिकित्सक द्वारा सत्यापित करें।`;
  } else {
    recommendationStatus = 'provisional_expert_review';
    summaryEn = `Provisional decision-support option(s) (${finalCandidates.length}) pending culture & sensitivity — NOT prescriptions. Regional Haryana AMR patterns are high; verify with attending veterinarian.`;
    summaryHi = `कल्चर/सेंसिटिविटी आने तक अस्थायी निर्णय-सहायता विकल्प (${finalCandidates.length}) — ये नुस्खा नहीं हैं। हरियाणा में प्रतिरोध अधिक है; चिकित्सक से सत्यापित करें।`;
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
    complianceCheckedAt: complianceAudit.checkedAt,
    adjunctiveConsiderationsEn: adjunctiveEn,
    adjunctiveConsiderationsHi: adjunctiveHi,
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
