/**
 * Editable Indian Veterinary Regulatory Compliance Rules
 * Seeded from verified Government of India notifications:
 * 1. Gazette Order S.O. 3224(E), 15 July 2025 (MoC / Export Inspection Council)
 * 2. G.S.R. 511(E), 2019 (CDSCO Colistin ban in food-producing animals)
 * 3. FSSAI Veterinary Drug Residues (Chloramphenicol, Nitrofurans)
 */
export const DEFAULT_REGULATORY_RULES = [
  {
    id: 'so_3224e_ceph_bl_combo',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(1)(e)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass: 'Combinations of cephalosporins with beta-lactamase inhibitors',
    matchMedicineIds: ['ceftriaxone_tazobactam', 'cefoperazone_sulbactam'],
    matchKeywords: [
      'ceftriaxone+tazobactam',
      'ceftriaxone tazobactam',
      'cefoperazone+sulbactam',
      'cefoperazone sulbactam',
      'ceftazidime+avibactam',
      'ceftolozane+tazobactam',
      'cefpodoxime+clavulanate',
      'cefuroxime+clavulanate',
      'cephalosporin+sulbactam',
      'cephalosporin+tazobactam',
      'tazobactam',
      'sulbactam',
    ],
    descriptionEn:
      'PROHIBITED for treatment of milch animals supplying export-regulated milk establishments under S.O. 3224(E). Do not recommend cephalosporin + beta-lactamase inhibitor combinations.',
    descriptionHi:
      'S.O. 3224(E) के अंतर्गत निर्यात-विनियमित दूध आपूर्ति वाले दुधारू पशुओं के उपचार में प्रतिबंधित। सेफलोस्पोरिन + बीटा-लैक्टमेज इनहिबिटर संयोजनों की अनुशंसा न करें।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_carbapenems',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(1)(g)(h)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass: 'Carbapenems & Penems',
    matchMedicineIds: ['meropenem'],
    matchKeywords: ['meropenem', 'imipenem', 'ertapenem', 'doripenem', 'faropenem', 'carbapenem'],
    descriptionEn:
      'PROHIBITED under S.O. 3224(E) for treatment of covered milch animals (critically important human reserve class).',
    descriptionHi:
      'S.O. 3224(E) के अंतर्गत दुधारू पशुओं के उपचार में पूर्णतः प्रतिबंधित (मनुष्यों के लिए अति-महत्वपूर्ण आरक्षित वर्ग)।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_glycopeptides',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(1)(k)(l)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass: 'Glycopeptides & Lipopeptides',
    matchMedicineIds: ['vancomycin'],
    matchKeywords: ['vancomycin', 'teicoplanin', 'daptomycin', 'glycopeptide', 'lipopeptide'],
    descriptionEn:
      'PROHIBITED under S.O. 3224(E) for treatment of covered milch animals.',
    descriptionHi: 'S.O. 3224(E) के अंतर्गत दुधारू पशुओं के उपचार में प्रतिबंधित।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_carboxypenicillins',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(1)(a)(b)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass: 'Carboxypenicillins & Ureidopenicillins',
    matchMedicineIds: ['ticarcillin', 'piperacillin'],
    matchKeywords: ['ticarcillin', 'carbenicillin', 'piperacillin', 'azlocillin', 'mezlocillin'],
    descriptionEn:
      'PROHIBITED under S.O. 3224(E) for treatment of covered milch animals.',
    descriptionHi: 'S.O. 3224(E) के अंतर्गत दुधारू पशुओं के उपचार में प्रतिबंधित।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_other_listed',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(1)(c,d,f,i,j,m-r)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass:
      'Ceftobiprole, Ceftaroline, Siderophore cephalosporins, Monobactams, Phosphonic acid derivatives, Oxazolidinones, Fidaxomicin, Plazomicin, Glycylcyclines, Eravacycline, Omadacycline',
    matchMedicineIds: ['fosfomycin', 'linezolid'],
    matchKeywords: [
      'ceftobiprole',
      'ceftaroline',
      'cefiderocol',
      'aztreonam',
      'fosfomycin',
      'linezolid',
      'tedizolid',
      'fidaxomicin',
      'plazomicin',
      'tigecycline',
      'eravacycline',
      'omadacycline',
    ],
    descriptionEn:
      'PROHIBITED under S.O. 3224(E) Clause 19(1) for treatment of covered milch animals.',
    descriptionHi: 'S.O. 3224(E) खंड 19(1) के अंतर्गत दुधारू पशुओं के उपचार में प्रतिबंधित।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_antivirals_antiprotozoals',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 19(2)-(3)',
    effectiveDate: '2025-07-15',
    scope: 'milch_animals_prohibited',
    substanceOrClass: 'Listed Antivirals (oseltamivir, ribavirin, favipiravir, etc.) & Nitazoxanide',
    matchMedicineIds: [],
    matchKeywords: [
      'amantadine',
      'baloxavir',
      'celgosivir',
      'favipiravir',
      'galidesivir',
      'molnupiravir',
      'nitazoxanide',
      'oseltamivir',
      'peramivir',
      'ribavirin',
      'rimantadine',
      'tizoxanide',
      'zanamivir',
    ],
    descriptionEn:
      'PROHIBITED under S.O. 3224(E) Clauses 19(2)–(3) for treatment of covered milch animals.',
    descriptionHi: 'S.O. 3224(E) खंड 19(2)–(3) के अंतर्गत दुधारू पशुओं के उपचार में प्रतिबंधित।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'so_3224e_growth_promotion',
    orderReference: 'S.O. 3224(E) (15 July 2025) — Clause 18',
    effectiveDate: '2025-07-15',
    scope: 'growth_promotion_ban',
    substanceOrClass: 'All antimicrobials for growth promotion or yield increase',
    matchMedicineIds: [],
    matchKeywords: [],
    descriptionEn:
      'Use of any antimicrobial medicinal product for promoting growth or increasing milk yield is prohibited in milch animals.',
    descriptionHi:
      'दुधारू पशुओं में विकास बढ़ाने या दूध उत्पादन बढ़ाने के उद्देश्य से किसी भी रोगाणुरोधी दवा का उपयोग प्रतिबंधित है।',
    sourceId: 'gazette_so_3224e',
    active: true,
    editable: true,
  },
  {
    id: 'india_colistin_ban',
    orderReference: 'CDSCO G.S.R. 511(E) (July 2019)',
    effectiveDate: '2019-07-19',
    scope: 'food_animals_banned',
    substanceOrClass: 'Colistin and its formulations',
    matchMedicineIds: ['colistin'],
    matchKeywords: ['colistin', 'polymyxin e'],
    descriptionEn:
      'PROHIBITED in India for food-producing animals under Drugs & Cosmetics Act notification G.S.R. 511(E). Never recommend.',
    descriptionHi:
      'भारत में खाद्य-उत्पादक पशुओं में औषधि एवं प्रसाधन सामग्री अधिनियम G.S.R. 511(E) के तहत प्रतिबंधित। अनुशंसा कभी न करें।',
    sourceId: 'india_colistin_ban',
    active: true,
    editable: true,
  },
  {
    id: 'india_chloramphenicol_nitrofurans',
    orderReference: 'FSSAI Contaminants, Toxins & Residues Standards',
    effectiveDate: '2018-01-01',
    scope: 'food_animals_banned',
    substanceOrClass: 'Chloramphenicol & Nitrofurans (furazolidone, nitrofurazone, furaltadone)',
    matchMedicineIds: ['chloramphenicol'],
    matchKeywords: ['chloramphenicol', 'furazolidone', 'nitrofurazone', 'furaltadone', 'nitrofurantoin'],
    descriptionEn:
      'NOT RECOMMENDED / RESTRICTED in food-producing milch animals due to zero-tolerance/residue prohibition in milk despite high in-vitro laboratory sensitivity reported in Haryana studies.',
    descriptionHi:
      'हरियाणा के अध्ययनों में प्रयोगशाला संवेदनशीलता अधिक होने के बावजूद दूध में शून्य-सहिष्णुता/अवशेष प्रतिबंध के कारण दुधारू पशुओं में अनुशंसित नहीं।',
    sourceId: 'india_fssai_residues',
    active: true,
    editable: true,
  },
];

function normalizeForCompliance(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[+\-/,_();:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkRegulatoryRestriction(medicineId, medicineName, activeIngredients, rules) {
  const nameNorm = normalizeForCompliance(medicineName);
  const activesList = Array.isArray(activeIngredients)
    ? activeIngredients
    : activeIngredients
    ? String(activeIngredients).split(/[+,;/]+/)
    : [];
  const activesNorm = activesList.map(normalizeForCompliance).filter(Boolean);
  const combinedNorm = [nameNorm, ...activesNorm].join(' ').trim();
  const normalizedId = String(medicineId || '').toLowerCase().trim();

  for (const rule of rules || []) {
    if (!rule || !rule.active) continue;
    if (rule.scope === 'growth_promotion_ban') continue;

    if (
      normalizedId &&
      (rule.matchMedicineIds || []).some((id) => String(id).toLowerCase() === normalizedId)
    ) {
      return rule;
    }

    if (
      (rule.matchKeywords || []).some((kw) => {
        const cleanKw = normalizeForCompliance(kw);
        if (!cleanKw) return false;
        if (combinedNorm.includes(cleanKw)) return true;
        // Also handle brand-style shortened names for cephalosporin + BLI combos
        if (cleanKw === 'tazobactam' && combinedNorm.includes('tazo')) return true;
        if (cleanKw === 'sulbactam' && combinedNorm.includes('sulb')) return true;
        return false;
      })
    ) {
      return rule;
    }
  }
  return null;
}

export function isMedicineEligibleForRecommendation(med, rules) {
  if (!med || med.active === false) return false;
  if (med.regulatoryStatus === 'prohibited_so_3224e' || med.regulatoryStatus === 'prohibited_other_india') {
    return false;
  }
  const hit = checkRegulatoryRestriction(
    med.id,
    `${med.brand || ''} ${med.nameEn || ''} ${med.nameHi || ''}`,
    med.activeIngredients || [],
    rules
  );
  return !hit;
}

export function isMedicineEligibleForAutoRecommendation(med, rules) {
  if (!isMedicineEligibleForRecommendation(med, rules)) return false;
  if (med.verificationStatus === 'UNVERIFIED' || med.legalEligibility === 'not_verified') return false;
  return true;
}

/**
 * Rechecks regulatory compliance across the entire medicine list whenever
 * the medicine database or regulatory rules are updated.
 */
export function recheckDatabaseCompliance(medicines, rules) {
  const eligibleIds = new Set();
  const restrictedIds = new Set();
  const unverifiedIds = new Set();
  const detailsById = {};

  for (const med of medicines || []) {
    const hit = checkRegulatoryRestriction(
      med.id,
      `${med.brand || ''} ${med.nameEn || ''} ${med.nameHi || ''}`,
      med.activeIngredients || [],
      rules
    );
    const staticallyProhibited =
      med.regulatoryStatus === 'prohibited_so_3224e' ||
      med.regulatoryStatus === 'prohibited_other_india' ||
      med.legalEligibility === 'prohibited';

    if (hit || staticallyProhibited) {
      restrictedIds.add(med.id);
      detailsById[med.id] = {
        eligible: false,
        status: 'prohibited',
        ruleId: hit ? hit.id : med.regulatoryStatus,
        orderReference: hit ? hit.orderReference : 'Indian Veterinary Regulation',
      };
    } else if (med.verificationStatus === 'UNVERIFIED' || med.legalEligibility === 'not_verified') {
      unverifiedIds.add(med.id);
      detailsById[med.id] = {
        eligible: false,
        status: 'not_verified',
        ruleId: null,
        orderReference: 'NOT VERIFIED — verify active ingredients & label',
      };
    } else {
      eligibleIds.add(med.id);
      detailsById[med.id] = { eligible: true, status: 'eligible', ruleId: null, orderReference: null };
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    eligibleCount: eligibleIds.size,
    restrictedCount: restrictedIds.size,
    unverifiedCount: unverifiedIds.size,
    eligibleIds,
    restrictedIds,
    unverifiedIds,
    detailsById,
  };
}

