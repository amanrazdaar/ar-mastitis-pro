import { getMedicineById } from '../data/medicines.js';

function inferPathogenFromLab(culture) {
  if (!culture || !culture.performed) {
    return { group: 'unknown', confirmed: false, noGrowth: false };
  }
  if (culture.noGrowth || culture.gramType === 'no_growth') {
    return { group: 'unknown', confirmed: false, noGrowth: true };
  }
  if (culture.organismGroup && culture.organismGroup !== 'unknown') {
    return { group: culture.organismGroup, confirmed: true, noGrowth: false };
  }
  const text = String(culture.organismIdentified || '').toLowerCase();
  if (text.includes('staph')) return { group: 'staphylococcus', confirmed: true, noGrowth: false };
  if (text.includes('strep')) return { group: 'streptococcus', confirmed: true, noGrowth: false };
  if (text.includes('e. coli') || text.includes('e.coli') || text.includes('escherichia'))
    return { group: 'e_coli', confirmed: true, noGrowth: false };
  if (text.includes('kleb')) return { group: 'klebsiella', confirmed: true, noGrowth: false };
  if (text.includes('coliform') || text.includes('enterobacter') || text.includes('citrobacter'))
    return { group: 'other_coliforms', confirmed: true, noGrowth: false };
  if (text.includes('mycoplasma')) return { group: 'mycoplasma', confirmed: true, noGrowth: false };
  if (text.includes('trueperella') || text.includes('arcanobacterium') || text.includes('corynebacterium'))
    return { group: 'trueperella_other', confirmed: true, noGrowth: false };
  if (text.includes('candida') || text.includes('yeast') || text.includes('fung') || text.includes('asperg'))
    return { group: 'fungal_yeast', confirmed: true, noGrowth: false };
  if (culture.gramType === 'fungal') return { group: 'fungal_yeast', confirmed: true, noGrowth: false };
  if (culture.gramType === 'gram_negative') return { group: 'other_coliforms', confirmed: true, noGrowth: false };
  if (culture.gramType === 'gram_positive') return { group: 'staphylococcus', confirmed: true, noGrowth: false };
  if (culture.organismIdentified && culture.organismIdentified.trim().length > 0) {
    return { group: 'unknown', confirmed: true, noGrowth: false };
  }
  return { group: 'unknown', confirmed: false, noGrowth: false };
}

export function runDiagnosticEngine(input) {
  const animal = input.animal || { species: 'cow' };
  const symptoms = input.symptoms || {};
  const hadPreviousAntibiotics = Boolean(input.hadPreviousAntibiotics);
  const previousAntibiotics = Array.isArray(input.previousAntibiotics) ? input.previousAntibiotics : [];
  const culture = input.culture || { performed: false };

  const udder = new Set(symptoms.udderSymptoms || []);
  const milk = new Set(symptoms.milkAppearance || []);
  const general = new Set(symptoms.generalCondition || []);
  const quarters = new Set(symptoms.affectedQuarters || []);

  const explanations = [];
  const sourceIds = new Set(['msd_cattle', 'msd_overview', 'india_svtg']);
  const investigations = new Set();

  const abnormalMilkList = [
    'clots',
    'flakes',
    'watery',
    'yellow',
    'blood',
    'pus_like',
    'brown_discolored',
    'thin_serous',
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
  const isSystemicIllness =
    hasFever || hasAppetiteReduced || hasAppetiteLoss || hasWeakness || hasDehydration || hasRecumbency;

  const hasSevereSystemic =
    hasRecumbency ||
    hasDehydration ||
    (hasAppetiteLoss && (hasFever || hasWeakness)) ||
    (hasWeakness && hasFever && hasSevereMilk);

  const individualQuarterCount = ['front_left', 'front_right', 'rear_left', 'rear_right'].filter((q) =>
    quarters.has(q)
  ).length;
  const isMultipleQuarters =
    quarters.has('multiple') || quarters.has('all') || individualQuarterCount >= 2;

  const priorAntibioticOnly = previousAntibiotics.filter((p) => {
    const med = getMedicineById(p.medicineId);
    return !med || med.isAntibiotic; // custom entries conservatively counted unless known non-antibiotic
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

    explanations.push({
      ruleId: 'prior_treatment_history_considered',
      textEn: `Previous treatment history considered (${previousAntibiotics.length} medicine(s), ${priorAntibioticOnly.length} antibacterial): ${failedCount} failed/worsened/relapsed, ${partialCount} partially improved, ${improvedCount} fully improved.${shortEntries.length > 0 ? ` ${shortEntries.length} entry/entries had a short duration (<3 days), which may reflect incomplete dosing rather than true resistance.` : ''}`,
      textHi: `पिछले उपचार इतिहास का विश्लेषण किया गया (${previousAntibiotics.length} दवा, ${priorAntibioticOnly.length} एंटीबायोटिक): ${failedCount} असफल/बिगड़ा/लौटा, ${partialCount} आंशिक सुधार, ${improvedCount} पूर्ण सुधार।${shortEntries.length > 0 ? ` ${shortEntries.length} प्रविष्टि कम अवधि (<3 दिन) की है — यह अधूरे कोर्स का संकेत हो सकता है।` : ''}`,
      sourceIds: ['msd_cattle', 'icar_haryana_2024'],
    });
  }

  const lab = inferPathogenFromLab(culture);
  if (culture.performed) {
    if (lab.noGrowth) {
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
  }

  const isSuspectedGangrenous =
    hasColdDiscoloredSkin ||
    (milk.has('brown_discolored') && milk.has('blood') && (hasSevereSystemic || hasWeakness || hasDehydration)) ||
    (milk.has('brown_discolored') && hasRecumbency);

  const isSevereToxic =
    !isSuspectedGangrenous &&
    (hasSevereSystemic ||
      (isSystemicIllness &&
        (milk.has('watery') || milk.has('thin_serous') || milk.has('brown_discolored')) &&
        (hasFever || hasAppetiteLoss || hasDehydration)));

  const isPureFibrosis =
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
    isActiveInfection = true;
    explanations.push({
      ruleId: 'gangrenous_emergency',
      textEn:
        'Discolored/cold udder tissue and/or bloody-brown secretion with severe systemic signs strongly indicates suspected gangrenous mastitis — immediate emergency veterinary intervention required.',
      textHi:
        'थन की ठंडी/रंग बदली त्वचा और/या खून-भूरा स्राव व गंभीर शारीरिक लक्षण संदिग्ध गैंग्रीनस थनैला दर्शाते हैं — तत्काल आपातकालीन पशु चिकित्सा सहायता आवश्यक है।',
      sourceIds: ['msd_overview', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'severe_toxic_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Severe endotoxemic coliform mastitis can closely mimic early ischemic/gangrenous changes.',
      reasonHi: 'गंभीर टॉक्सिक कोलीफॉर्म थनैला प्रारंभिक गैंग्रीनस लक्षणों जैसा दिख सकता है।',
    });
    investigations.add('inv_emergency_vet_exam');
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cbc_hydration');
  } else if (isSevereToxic) {
    primaryCondition = 'severe_toxic_mastitis';
    severity = 'emergency';
    isEmergency = true;
    isActiveInfection = true;
    explanations.push({
      ruleId: 'toxic_emergency',
      textEn:
        'Systemic illness signs (fever, anorexia, weakness, dehydration, or recumbency) with mastitis indicate severe toxic mastitis. Intramammary treatment alone is NOT adequate.',
      textHi:
        'थनैला के साथ गंभीर शारीरिक लक्षण (बुखार, भूख बंद, कमजोरी, निर्जलीकरण या बैठ जाना) गंभीर टॉक्सिक थनैला दर्शाते हैं। केवल इंट्रामैमरी ट्यूब उपचार पर्याप्त नहीं है।',
      sourceIds: ['msd_cattle', 'msd_overview'],
    });
    differentials.push({
      diseaseId: 'acute_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Rapidly progressing acute bacterial mastitis with systemic inflammatory response.',
      reasonHi: 'तेजी से बढ़ता तीव्र जीवाणु थनैला जिसमें संपूर्ण शरीर प्रभावित हो रहा है।',
    });
    if (milk.has('blood') || milk.has('brown_discolored')) {
      differentials.push({
        diseaseId: 'gangrenous_mastitis',
        likelihood: 'low',
        reasonEn: 'Monitor udder/teat skin closely for coldness or blue/purple/black discoloration.',
        reasonHi: 'थन की त्वचा के ठंडे होने या नीला/काला पड़ने की कड़ी निगरानी रखें।',
      });
    }
    investigations.add('inv_emergency_vet_exam');
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cbc_hydration');
  } else if (isPureFibrosis) {
    primaryCondition = 'fibrosis_chronic_damage';
    severity = 'mild';
    isActiveInfection = false;
    isChronicTissueDamage = true;
    requiresCMTOrSCC = true;
    explanations.push({
      ruleId: 'fibrosis_not_active_infection',
      textEn:
        'Fibrosis / firm scar tissue or shrunken quarter detected WITHOUT active heat, pain, redness, abnormal milk, or systemic illness. Classified as chronic structural tissue damage, NOT confirmed active bacterial infection.',
      textHi:
        'सक्रिय गर्मी, दर्द, लालिमा, असामान्य दूध या बुखार के बिना फाइब्रोसिस / सिकुड़ा थन पाया गया। इसे सक्रिय जीवाणु संक्रमण के बजाय स्थायी ऊतक क्षति के रूप में वर्गीकृत किया गया है।',
      sourceIds: ['msd_overview', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'subclinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'A low-grade persistent infection can coexist inside fibrotic quarters — confirm with CMT/SCC and culture.',
      reasonHi: 'फाइब्रोसिस वाले थन में धीमा छिपा संक्रमण भी हो सकता है — CMT/SCC व कल्चर से जांच करें।',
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
        ? 'No visible udder inflammation or milk clots reported, only reduced milk yield / history concern. Subclinical mastitis cannot be diagnosed visually — CMT or SCC testing is required.'
        : 'No visible signs of clinical mastitis reported. Use CMT or SCC screening to assess for subclinical mastitis.',
      textHi: hasReducedYield
        ? 'थन में कोई दृश्य सूजन या दूध में थक्के नहीं हैं, केवल दूध में कमी है। सबक्लीनिकल थनैला केवल देखकर तय नहीं होता — CMT या SCC जांच अनिवार्य है।'
        : 'क्लीनिकल थनैला के दृश्य लक्षण नहीं हैं। सबक्लीनिकल थनैला की जांच के लिए CMT या SCC परीक्षण करें।',
      sourceIds: ['msd_cattle', 'india_svtg', 'icar_buffalo_2024'],
    });
    if (lab.confirmed) {
      differentials.push({
        diseaseId: 'chronic_mastitis',
        likelihood: 'moderate',
        reasonEn: 'Culture-positive subclinical cases may persist silently if untreated or walled off.',
        reasonHi: 'कल्चर-पॉजिटिव सबक्लीनिकल मामले बिना पता चले लंबे समय तक चल सकते हैं।',
      });
    }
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
        'Recurrent/chronic episode with prior incomplete or failed antibiotic response. Strongly suspect resistant pathogen, biofilm/S. aureus, Mycoplasma, or fungal/yeast etiology.',
      textHi:
        'पिछले असफल/आंशिक एंटीबायोटिक उपचार के साथ बार-बार होने वाला थनैला। दवा-प्रतिरोधी जीवाणु, स्टैफ. ऑरियस, माइकोप्लाज्मा या फफूंद की संभावना अधिक है।',
      sourceIds: ['icar_haryana_2024', 'icar_buffalo_2024', 'msd_cattle'],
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
        reasonEn: 'Concurrent structural scarring limits antibiotic penetration and cure rates.',
        reasonHi: 'साथ में मौजूद फाइब्रोसिस दवा के असर व ठीक होने की संभावना को कम करता है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_fungal_mycoplasma_screen');
    investigations.add('inv_cmt_scc');
  } else if (symptoms.duration === 'gt_7d' || (symptoms.duration === 'recurrent_chronic' && !hasFailedPriorAbx)) {
    primaryCondition = 'chronic_mastitis';
    severity = isSystemicIllness ? 'severe' : hasSevereMilk || hasAcuteLocalInflammation ? 'moderate' : 'mild';
    isActiveInfection = true;
    explanations.push({
      ruleId: 'chronic_duration',
      textEn:
        'Symptoms lasting longer than 7 days or chronic history indicate chronic mastitis. Evaluate for concurrent fibrosis and avoid blind repeated antibiotics.',
      textHi:
        '7 दिन से अधिक की अवधि या जीर्ण इतिहास क्रॉनिक थनैला दर्शाता है। फाइब्रोसिस की जांच करें और बिना कल्चर बार-बार एंटीबायोटिक न बदलें।',
      sourceIds: ['msd_overview', 'icar_haryana_2024'],
    });
    if (hasFibrosis) {
      differentials.push({
        diseaseId: 'fibrosis_chronic_damage',
        likelihood: 'moderate',
        reasonEn: 'Long-standing mastitis frequently results in irreversible scar tissue alongside infection.',
        reasonHi: 'लंबे थनैला से संक्रमण के साथ स्थायी फाइब्रोसिस बन सकता है।',
      });
    } else if (hasFailedPriorAbx) {
      differentials.push({
        diseaseId: 'recurrent_mastitis',
        likelihood: 'moderate',
        reasonEn: 'Prior partial/failed antibiotic outcome raises risk of MDR recurrence.',
        reasonHi: 'पिछले असफल उपचार से बहु-दवा प्रतिरोधी पुनरावृत्ति का जोखिम है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_cmt_scc');
    if (isMultipleQuarters) investigations.add('inv_fungal_mycoplasma_screen');
  } else if (
    hasFailedPriorAbx &&
    priorAntibioticOnly.some((p) => p.outcome === 'relapsed' || p.outcome === 'no_improvement')
  ) {
    primaryCondition = 'recurrent_mastitis';
    severity = isSystemicIllness ? 'severe' : hasAcuteLocalInflammation || hasSevereMilk ? 'moderate' : 'mild';
    isActiveInfection = true;
    explanations.push({
      ruleId: 'prior_relapse_failure',
      textEn:
        'Prior antibiotic treatment failed or relapsed during this episode/history — flagged as recurrent/non-responsive mastitis requiring culture & sensitivity.',
      textHi:
        'पिछले एंटीबायोटिक उपचार से आराम नहीं मिला या रोग लौट आया — इसे बार-बार/अप्रतिक्रियाशील थनैला मानते हुए कल्चर व सेंसिटिविटी की सलाह दी जाती है।',
      sourceIds: ['icar_haryana_2024', 'msd_cattle'],
    });
    differentials.push({
      diseaseId: 'clinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Active clinical episode possibly caused by antimicrobial-resistant bacteria.',
      reasonHi: 'संभावित एंटीबायोटिक-प्रतिरोधी जीवाणु के कारण सक्रिय क्लीनिकल थनैला।',
    });
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_fungal_mycoplasma_screen');
  } else if (
    (symptoms.duration === 'lt_24h' || symptoms.duration === 'd_1_3') &&
    (hasAcuteLocalInflammation || hasFever || hasAppetiteReduced)
  ) {
    primaryCondition = 'acute_mastitis';
    if (isSystemicIllness || (hasSevereMilk && hasAcuteLocalInflammation && isMultipleQuarters)) {
      severity = 'severe';
    } else if (hasAcuteLocalInflammation || hasAbnormalMilk) {
      severity = 'moderate';
    } else {
      severity = 'mild';
    }
    isActiveInfection = true;
    explanations.push({
      ruleId: 'acute_onset',
      textEn:
        'Rapid-onset mastitis (≤72 hours) with active inflammation (swelling, heat, pain, or redness) and/or systemic signs indicates acute clinical mastitis.',
      textHi:
        'तेज शुरुआत (≤72 घंटे) के साथ सक्रिय थन सूजन (सूजन, गर्मी, दर्द या लालिमा) व/या बुखार तीव्र क्लीनिकल थनैला दर्शाता है।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    differentials.push({
      diseaseId: 'clinical_mastitis',
      likelihood: 'moderate',
      reasonEn: 'Standard mild–moderate clinical mastitis presentation if systemic signs remain absent.',
      reasonHi: 'यदि शारीरिक लक्षण न हों तो यह हल्का–मध्यम क्लीनिकल थनैला हो सकता है।',
    });
    if (isSystemicIllness) {
      differentials.push({
        diseaseId: 'severe_toxic_mastitis',
        likelihood: 'low',
        reasonEn: 'Close monitoring advised — fever/reduced appetite can escalate rapidly to toxic mastitis.',
        reasonHi: 'कड़ी निगरानी रखें — बुखार या भूख में कमी तेजी से टॉक्सिक थनैला में बदल सकती है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
    investigations.add('inv_vet_physical_exam');
  } else {
    primaryCondition = 'clinical_mastitis';
    if (isSystemicIllness) {
      severity = 'severe';
    } else if (hasAcuteLocalInflammation || hasSevereMilk || isMultipleQuarters) {
      severity = 'moderate';
    } else {
      severity = 'mild';
    }
    isActiveInfection = true;
    explanations.push({
      ruleId: 'clinical_default',
      textEn:
        'Visible milk abnormality and/or localized udder signs without severe systemic collapse indicate active clinical mastitis.',
      textHi:
        'दूध में दृश्य असामान्यता और/या स्थानीय थन लक्षण (बिना गंभीर शारीरिक संकट के) सक्रिय क्लीनिकल थनैला दर्शाते हैं।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
    if (symptoms.duration === 'lt_24h' || symptoms.duration === 'd_1_3') {
      differentials.push({
        diseaseId: 'acute_mastitis',
        likelihood: 'low',
        reasonEn: 'Early onset — reassess promptly if heat, pain, swelling, or fever increase.',
        reasonHi: 'प्रारंभिक अवस्था — गर्मी, दर्द, सूजन या बुखार बढ़ने पर तुरंत पुनर्मूल्यांकन करें।',
      });
    }
    if (hasHardness || hasFibrosis) {
      differentials.push({
        diseaseId: 'chronic_mastitis',
        likelihood: 'moderate',
        reasonEn: 'Firmness/fibrosis suggests an underlying prolonged or recurrent process.',
        reasonHi: 'कठोरता/फाइब्रोसिस लंबे या बार-बार होने वाले संक्रमण की संभावना दर्शाता है।',
      });
    }
    investigations.add('inv_milk_culture_ast');
  }

  if (isMultipleQuarters) {
    explanations.push({
      ruleId: 'multiple_quarters',
      textEn:
        'Multiple quarters affected: increases likelihood of contagious spread (e.g., Staphylococcus, Streptococcus, Mycoplasma) or systemic susceptibility. Isolate animal and milk last.',
      textHi:
        'एक से अधिक थन प्रभावित: संक्रामक जीवाणु (स्टैफिलोकोकस, स्ट्रेप्टोकोकस, माइकोप्लाज्मा) के फैलाव का जोखिम अधिक। पशु को अलग रखें और सबसे अंत में दुहें।',
      sourceIds: ['msd_cattle', 'icar_haryana_2024'],
    });
    investigations.add('inv_milking_hygiene_audit');
  }

  if (animal.species === 'buffalo') {
    sourceIds.add('icar_buffalo_2024');
    explanations.push({
      ruleId: 'buffalo_haryana_context',
      textEn:
        'Buffalo (Haryana context): ICAR studies report high prevalence of chronic/subclinical cases and substantial resistance to neomycin (76.36%) and amoxicillin+cloxacillin (52.78%) in buffalo isolates. Culture-based selection is strongly advised.',
      textHi:
        'भैंस (हरियाणा संदर्भ): ICAR अध्ययनों में भैंस के थनैला में क्रॉनिक/सबक्लीनिकल मामलों की अधिकता और नियोमाइसिन (76.36%) व अमोक्सिसिलिन+क्लोक्सासिलिन (52.78%) के प्रति उच्च प्रतिरोध दर्ज हुआ है। कल्चर-आधारित चयन की सख्त सलाह है।',
      sourceIds: ['icar_buffalo_2024'],
    });
  } else {
    sourceIds.add('icar_haryana_2024');
  }

  if (symptoms.milkPhoto1 || symptoms.milkPhoto2) {
    explanations.push({
      ruleId: 'photo_supplementary_only',
      textEn:
        'Attached milk photographs are recorded as visual documentation of abnormalities only. Photographs CANNOT identify bacterial species or replace laboratory culture.',
      textHi:
        'संलग्न दूध की तस्वीरें केवल दृश्य असामान्यता के रिकॉर्ड के लिए हैं। तस्वीरें जीवाणु की पहचान नहीं कर सकतीं और न ही लैब कल्चर का विकल्प हैं।',
      sourceIds: ['msd_cattle', 'india_svtg'],
    });
  }

  let suspectedPathogen = 'unknown';
  let pathogenCandidates = [];
  let evidenceLevel = 'insufficient_evidence';

  if (lab.noGrowth) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = ['mycoplasma', 'fungal_yeast'];
    evidenceLevel = 'insufficient_evidence';
  } else if (lab.confirmed) {
    suspectedPathogen = lab.group;
    pathogenCandidates = lab.group === 'unknown' ? [] : [lab.group];
    evidenceLevel = 'confirmed_lab';
  } else if (isPureFibrosis) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = [];
    evidenceLevel = 'insufficient_evidence';
  } else if (isSubclinical) {
    suspectedPathogen = 'unknown';
    pathogenCandidates = ['staphylococcus', 'streptococcus'];
    evidenceLevel = 'insufficient_evidence';
  } else {
    const scores = {
      staphylococcus: 2,
      streptococcus: 1,
      e_coli: 1,
      klebsiella: 0,
      other_coliforms: 0,
      mycoplasma: 0,
      trueperella_other: 0,
      fungal_yeast: 0,
    };

    if (milk.has('watery') || milk.has('thin_serous') || milk.has('brown_discolored')) {
      scores.e_coli += 4;
      scores.klebsiella += 3;
      scores.other_coliforms += 2;
    }
    if (isSystemicIllness || isSevereToxic) {
      scores.e_coli += 3;
      scores.klebsiella += 2;
    }
    if (hasColdDiscoloredSkin || (milk.has('blood') && hasSevereSystemic)) {
      scores.staphylococcus += 3;
      scores.e_coli += 2;
    }
    if (milk.has('flakes') || milk.has('clots')) {
      scores.staphylococcus += 2;
      scores.streptococcus += 2;
    }
    if (milk.has('blood') && !hasSevereSystemic) {
      scores.streptococcus += 2;
      scores.staphylococcus += 1;
    }
    if (hasFibrosis || symptoms.duration === 'gt_7d' || symptoms.duration === 'recurrent_chronic') {
      scores.staphylococcus += 3;
      scores.mycoplasma += 2;
    }
    if (isMultipleQuarters && milk.has('watery') && !hasFever) {
      scores.mycoplasma += 3;
    }
    if (milk.has('pus_like') || (milk.has('yellow') && hasHardness)) {
      scores.trueperella_other += 3;
    }
    if (hasFailedPriorAbx && milk.has('watery')) {
      scores.fungal_yeast += 2;
      scores.mycoplasma += 2;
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
      evidenceLevel = sorted[0][1] >= 6 ? 'strongly_suspected' : 'possible';
    } else {
      suspectedPathogen = 'unknown';
      pathogenCandidates = ['staphylococcus', 'streptococcus', 'e_coli'];
      evidenceLevel = 'possible';
    }
  }

  return {
    primaryCondition,
    differentials: differentials.slice(0, 2),
    severity,
    suspectedPathogen,
    suspectedPathogenCandidates: pathogenCandidates,
    evidenceLevel,
    isLabConfirmed: lab.confirmed,
    isActiveInfection,
    isChronicTissueDamage,
    isSystemicIllness,
    isEmergency,
    requiresCMTOrSCC,
    noBacterialGrowth: lab.noGrowth,
    recommendedInvestigations: Array.from(investigations),
    ruleExplanations: explanations,
    sourceIds: Array.from(sourceIds),
  };
}
