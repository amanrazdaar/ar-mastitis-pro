export const VERIFY_PRODUCT_MSG_EN =
  'Product-specific dosage and withdrawal information must be verified by the attending veterinarian.';
export const VERIFY_PRODUCT_MSG_HI =
  'उत्पाद-विशिष्ट खुराक और मिल्क/मीट विड्रॉल अवधि की पुष्टि उपचारकर्ता पशु चिकित्सक द्वारा की जानी चाहिए।';

export const MEDICINE_CATEGORIES = [
  'injectable_antibiotics',
  'intramammary_infusions',
  'anti_inflammatory',
  'steroids',
  'other_custom',
];

/**
 * Structured Veterinary Medicine Knowledge Base (India / Haryana)
 * Categories:
 * 1. injectable_antibiotics
 * 2. intramammary_infusions
 * 3. anti_inflammatory (NSAIDs — NOT antibiotics!)
 * 4. steroids (Corticosteroids — NOT antibiotics!)
 * 5. other_custom (handled dynamically in checklist UI)
 *
 * Prohibited entries remain in this file solely for historical-record labeling
 * and active-ingredient compliance blocking — they are NEVER displayed in the
 * recommendation interface or offered as selectable choices.
 */
export const MEDICINES = [
  // ---- CORE ANTIBIOTICS ----
  {
    id: 'gentamicin',
    nameEn: 'Gentamicin',
    nameHi: 'जेंटामाइसिन',
    activeIngredients: ['Gentamicin sulfate'],
    medicineClass: 'aminoglycoside',
    categories: ['injectable_antibiotics', 'intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    isCoreRequested: true,
    routes: ['intramammary', 'injectable'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Aminoglycoside antibiotic with activity against many Gram-negative coliforms and Staphylococcus spp. Culture & sensitivity is required to confirm susceptibility.',
      notesHi:
        'अमीनोग्लाइकोसाइड एंटीबायोटिक, जो कई ग्राम-नेगेटिव कोलीफॉर्म और स्टैफिलोकोकस प्रजातियों के विरुद्ध प्रभावी है। संवेदनशीलता की पुष्टि के लिए कल्चर व सेंसिटिविटी आवश्यक है।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    regionalResistanceWarning: {
      species: 'both',
      region: 'Haryana',
      warningEn:
        'ICAR Haryana studies reported high gentamicin sensitivity overall across 4 districts (IJAnS 2024), while a buffalo-specific study noted 55.99% sensitivity. Variable farm resistance means individual culture/sensitivity remains mandatory.',
      warningHi:
        'ICAR हरियाणा के अध्ययनों में 4 जिलों में जेंटामाइसिन की संवेदनशीलता अधिक पाई गई (IJAnS 2024), जबकि भैंसों के एक अध्ययन में यह 55.99% थी। फार्म के अनुसार भिन्नता के कारण व्यक्तिगत कल्चर/सेंसिटिविटी अनिवार्य है।',
      sourceId: 'icar_haryana_2024',
    },
    approvedIndicationsEn:
      'Veterinary prescription-only use for susceptible bacterial mastitis; verify exact Indian label approval for cow/buffalo and lactation stage.',
    approvedIndicationsHi:
      'संवेदनशील जीवाणुजनित थनैला के लिए केवल पशु चिकित्सक के परामर्श पर उपयोग; गाय/भैंस व दुग्ध अवस्था हेतु भारतीय उत्पाद लेबल सत्यापित करें।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Nephrotoxic and ototoxic risk, especially in dehydrated/systemically toxic animals or prolonged systemic use. Use cautiously with NSAIDs or other nephrotoxic drugs. Not effective against fungi or Mycoplasma.',
    contraindicationsHi:
      'निर्जलित या गंभीर टॉक्सिक पशुओं में गुर्दे व श्रवण विषाक्तता का जोखिम। अन्य नेफ्रोटॉक्सिक दवाओं के साथ सावधानी बरतें। फफूंद या माइकोप्लाज्मा के विरुद्ध प्रभावी नहीं।',
    sourceIds: ['icar_haryana_2024', 'icar_buffalo_2024', 'india_svtg', 'msd_cattle'],
  },
  {
    id: 'neomycin',
    nameEn: 'Neomycin',
    nameHi: 'नियोमाइसिन',
    activeIngredients: ['Neomycin sulfate'],
    medicineClass: 'aminoglycoside',
    categories: ['intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    isCoreRequested: true,
    routes: ['intramammary'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Aminoglycoside antibiotic historically used in intramammary mastitis tubes (often combined with beta-lactams or corticosteroids). Increasing regional resistance reported in Haryana buffaloes.',
      notesHi:
        'अमीनोग्लाइकोसाइड एंटीबायोटिक, जो प्रायः इंट्रामैमरी ट्यूब (अक्सर अन्य दवाओं के संयोजन में) में उपयोग की जाती है। हरियाणा की भैंसों में इसके प्रति उच्च प्रतिरोध दर्ज किया गया है।',
    },
    regulatoryStatus: 'requires_caution',
    regionalResistanceWarning: {
      species: 'buffalo',
      region: 'Haryana',
      warningEn:
        'CAUTION (Haryana Buffalo Evidence): A Haryana buffalo mastitis study (ICAR IJAnS 2024, 5,665 samples) reported 76.36% resistance to neomycin. Do NOT use empirically in buffaloes without culture sensitivity confirmation.',
      warningHi:
        'सावधानी (हरियाणा भैंस अध्ययन): हरियाणा में भैंस के थनैला के अध्ययन (ICAR IJAnS 2024) में नियोमाइसिन के प्रति 76.36% प्रतिरोध पाया गया। कल्चर सेंसिटिविटी के बिना अनुभवजन्य उपयोग न करें।',
      sourceId: 'icar_buffalo_2024',
    },
    approvedIndicationsEn:
      'Only where confirmed susceptible on culture/sensitivity and matching an approved Indian intramammary product label.',
    approvedIndicationsHi:
      'केवल वहीं जहाँ कल्चर/सेंसिटिविटी में संवेदनशील पुष्टि हो और अनुमोदित भारतीय इंट्रामैमरी उत्पाद लेबल से मेल खाए।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Do not rely on neomycin as systemic therapy. Nephrotoxicity/ototoxicity if absorbed systemically. Ineffective against Mycoplasma, yeasts/fungi, and many MDR mastitis isolates.',
    contraindicationsHi:
      'सिस्टमिक उपचार के रूप में निर्भर न रहें। रक्त में अवशोषण पर गुर्दे/श्रवण विषाक्तता का जोखिम। माइकोप्लाज्मा, फफूंद व कई बहु-दवा प्रतिरोधी जीवाणुओं पर अप्रभावी।',
    sourceIds: ['icar_buffalo_2024', 'india_svtg', 'msd_cattle'],
  },
  {
    id: 'neomycin_prednisolone_combo',
    nameEn: 'Neomycin + Prednisolone (Combination)',
    nameHi: 'नियोमाइसिन + प्रेडनिसोलोन (संयोजन)',
    activeIngredients: ['Neomycin sulfate', 'Prednisolone'],
    medicineClass: 'combination',
    categories: ['intramammary_infusions'],
    isAntibiotic: true,
    isCombination: true,
    routes: ['intramammary'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Combination product containing an aminoglycoside antibiotic (neomycin) plus a corticosteroid (prednisolone). Must be excluded if neomycin is resistant or unsuitable.',
      notesHi:
        'संयोजन उत्पाद: अमीनोग्लाइकोसाइड एंटीबायोटिक (नियोमाइसिन) + कॉर्टिकोस्टेरॉइड (प्रेडनिसोलोन)। नियोमाइसिन प्रतिरोधी होने पर इसे न चुनें।',
    },
    regulatoryStatus: 'requires_caution',
    regionalResistanceWarning: {
      species: 'buffalo',
      region: 'Haryana',
      warningEn:
        'Contains neomycin — 76.36% resistance reported in Haryana buffalo mastitis isolates (ICAR IJAnS 2024). Confirm culture sensitivity before consideration.',
      warningHi:
        'इसमें नियोमाइसिन शामिल है — हरियाणा में भैंस थनैला के नमूनों में 76.36% प्रतिरोध दर्ज (ICAR IJAnS 2024)। विचार से पहले कल्चर सेंसिटिविटी जांचें।',
      sourceId: 'icar_buffalo_2024',
    },
    approvedIndicationsEn:
      'Record complete active ingredients whenever combination tubes are used. Only consider if neomycin component is culture-sensitive and corticosteroid is not contraindicated.',
    approvedIndicationsHi:
      'संयोजन ट्यूब के सभी सक्रिय घटकों को दर्ज करें। केवल तभी विचार करें जब नियोमाइसिन कल्चर-संवेदनशील हो और स्टेरॉइड निषिद्ध न हो।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Contraindicated if resistant to neomycin, fungal mastitis, late pregnancy risk from corticosteroid, or severe untreated systemic toxemia.',
    contraindicationsHi:
      'नियोमाइसिन प्रतिरोध, फफूंद थनैला, अंतिम गर्भावस्था में स्टेरॉइड जोखिम, या गंभीर अनुपचारित सिस्टमिक टॉक्सिमिया में निषिद्ध।',
    sourceIds: ['icar_buffalo_2024', 'msd_cattle'],
  },
  {
    id: 'amikacin',
    nameEn: 'Amikacin',
    nameHi: 'एमिकासिन',
    activeIngredients: ['Amikacin sulfate'],
    medicineClass: 'aminoglycoside',
    categories: ['injectable_antibiotics', 'intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'intramammary'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Broad-spectrum aminoglycoside frequently tested in Haryana mastitis panels. Use strictly based on culture/sensitivity and veterinary oversight.',
      notesHi:
        'व्यापक-स्पेक्ट्रम अमीनोग्लाइकोसाइड, जो हरियाणा के थनैला पैनल में प्रायः परखी जाती है। केवल कल्चर/सेंसिटिविटी व पशु चिकित्सक के निर्देश पर उपयोग करें।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    approvedIndicationsEn:
      'Reserved/targeted veterinary option when culture-confirmed susceptible; verify Indian product label and withdrawal period.',
    approvedIndicationsHi:
      'कल्चर में संवेदनशील पुष्टि होने पर लक्षित पशु चिकित्सा विकल्प; भारतीय उत्पाद लेबल व विड्रॉल अवधि सत्यापित करें।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Nephrotoxicity/ototoxicity risk. Avoid in dehydrated or renally compromised cattle/buffaloes.',
    contraindicationsHi: 'गुर्दे/श्रवण विषाक्तता जोखिम। निर्जलित या गुर्दे की समस्या वाले पशुओं में बचें।',
    sourceIds: ['icar_haryana_2024', 'icar_buffalo_2024', 'india_svtg'],
  },
  {
    id: 'enrofloxacin',
    nameEn: 'Enrofloxacin',
    nameHi: 'एनरोफ्लोक्सासिन',
    activeIngredients: ['Enrofloxacin'],
    medicineClass: 'fluoroquinolone',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: true,
      fungal: false,
      notesEn:
        'Fluoroquinolone (critically important antimicrobial class). High sensitivity reported in Haryana studies, especially for Gram-negative coliforms — reserve for severe/confirmed cases to preserve efficacy.',
      notesHi:
        'फ्लोरोक्विनोलोन (अति-महत्वपूर्ण रोगाणुरोधी वर्ग)। हरियाणा के अध्ययनों में विशेषकर ग्राम-नेगेटिव के लिए उच्च संवेदनशीलता; इसे गंभीर/कल्चर-पुष्ट मामलों के लिए सुरक्षित रखें।',
    },
    regulatoryStatus: 'requires_caution',
    regulatoryNoteEn:
      'Antimicrobial stewardship: Fluoroquinolones are Highest Priority Critically Important Antimicrobials (HP-CIA). Reserve for culture-confirmed or severe systemic cases under veterinary prescription.',
    regulatoryNoteHi:
      'रोगाणुरोधी प्रबंधन: फ्लोरोक्विनोलोन उच्च-प्राथमिकता अति-महत्वपूर्ण एंटीबायोटिक है। केवल गंभीर या कल्चर-पुष्ट मामलों में पशु चिकित्सक के परामर्श से उपयोग करें।',
    approvedIndicationsEn:
      'Targeted systemic therapy for confirmed susceptible Gram-negative / severe clinical mastitis; verify Indian veterinary label.',
    approvedIndicationsHi:
      'पुष्ट संवेदनशील ग्राम-नेगेटिव/गंभीर थनैला हेतु लक्षित सिस्टमिक उपचार; भारतीय पशु चिकित्सा लेबल सत्यापित करें।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Do not use routinely for mild uncomplicated mastitis or growth promotion. Respect strict milk and meat withdrawal periods.',
    contraindicationsHi:
      'हल्के सामान्य थनैला में नियमित उपयोग न करें। सख्त मिल्क और मीट विड्रॉल अवधि का पालन करें।',
    sourceIds: ['icar_haryana_2024', 'icar_buffalo_2024', 'india_svtg', 'msd_cattle'],
  },
  {
    id: 'ceftriaxone',
    nameEn: 'Ceftriaxone (Single Agent)',
    nameHi: 'सेफ्ट्रियाक्सोन (एकल घटक)',
    activeIngredients: ['Ceftriaxone sodium'],
    medicineClass: 'cephalosporin_3g',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        '3rd-generation cephalosporin (HP-CIA). Single-agent only — NOT combined with beta-lactamase inhibitors. Reserve for confirmed/severe cases.',
      notesHi:
        'तीसरी पीढ़ी की सेफलोस्पोरिन। केवल एकल घटक — बीटा-लैक्टमेज इनहिबिटर के बिना। केवल गंभीर/कल्चर-पुष्ट मामलों के लिए सुरक्षित रखें।',
    },
    regulatoryStatus: 'requires_caution',
    regulatoryNoteEn:
      'Single-agent 3G cephalosporin (NOT combined with beta-lactamase inhibitors). Confirm current export/domestic dairy compliance and veterinary prescription.',
    regulatoryNoteHi:
      'एकल तीसरी पीढ़ी की सेफलोस्पोरिन (बीटा-लैक्टमेज इनहिबिटर के बिना)। वर्तमान डेयरी अनुपालन व चिकित्सक परामर्श की पुष्टि करें।',
    approvedIndicationsEn:
      'Reserve systemic veterinary option for severe/systemic mastitis when supported by susceptibility testing and local product approval.',
    approvedIndicationsHi:
      'गंभीर/सिस्टमिक थनैला हेतु आरक्षित विकल्प (सेंसिटिविटी व स्थानीय अनुमोदन के अधीन)।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Hypersensitivity to beta-lactams. Verify product label contains single-agent active ingredient only.',
    contraindicationsHi:
      'बीटा-लैक्टम एलर्जी में निषिद्ध। उत्पाद लेबल पर केवल एकल सक्रिय घटक की पुष्टि करें।',
    sourceIds: ['india_svtg', 'gazette_so_3224e', 'msd_cattle'],
  },
  {
    id: 'cefoperazone',
    nameEn: 'Cefoperazone (Single Agent)',
    nameHi: 'सेफोपेराजोन (एकल घटक)',
    activeIngredients: ['Cefoperazone sodium'],
    medicineClass: 'cephalosporin_3g',
    categories: ['intramammary_infusions', 'injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['intramammary', 'injectable'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: true,
      mycoplasma: false,
      fungal: false,
      notesEn:
        '3rd-generation cephalosporin reported with notable sensitivity in Haryana 4-district study (single agent only).',
      notesHi:
        'तीसरी पीढ़ी की सेफलोस्पोरिन (हरियाणा 4-जिला अध्ययन में अच्छी संवेदनशीलता, केवल एकल घटक)।',
    },
    regulatoryStatus: 'requires_caution',
    regulatoryNoteEn:
      'HP-CIA antimicrobial. Single-agent only; confirm current Indian dairy compliance and approved product label.',
    regulatoryNoteHi:
      'अति-महत्वपूर्ण वर्ग। केवल एकल घटक; वर्तमान भारतीय डेयरी अनुपालन व अनुमोदित लेबल की पुष्टि करें।',
    approvedIndicationsEn:
      'Culture-guided or severe mastitis under veterinary prescription; verify approved Indian product label.',
    approvedIndicationsHi:
      'कल्चर-आधारित या गंभीर थनैला में पशु चिकित्सक के परामर्श से उपयोग; भारतीय उत्पाद लेबल सत्यापित करें।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Beta-lactam hypersensitivity. Avoid routine empirical use without veterinary justification.',
    contraindicationsHi: 'बीटा-लैक्टम एलर्जी में निषिद्ध। बिना चिकित्सक कारण नियमित अनुभवजन्य उपयोग न करें।',
    sourceIds: ['icar_haryana_2024', 'gazette_so_3224e', 'india_svtg'],
  },
  {
    id: 'penicillin_g',
    nameEn: 'Penicillin G',
    nameHi: 'पेनिसिलिन जी',
    activeIngredients: ['Benzylpenicillin (Penicillin G)'],
    medicineClass: 'beta_lactam_penicillin',
    categories: ['injectable_antibiotics', 'intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['intramammary', 'injectable'],
    spectrum: {
      gramPositive: true,
      gramNegative: false,
      coliforms: false,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Narrow-spectrum beta-lactam effective mainly against susceptible Streptococcus spp. and non-beta-lactamase-producing Staphylococcus spp. Very high resistance reported across Haryana.',
      notesHi:
        'संकीर्ण-स्पेक्ट्रम बीटा-लैक्टम, मुख्यतः संवेदनशील स्ट्रेप्टोकोकस पर प्रभावी। हरियाणा में इसके प्रति अत्यधिक प्रतिरोध दर्ज किया गया है।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    regionalResistanceWarning: {
      species: 'both',
      region: 'Haryana',
      warningEn:
        'ICAR Haryana study (IJAnS 2024) identified penicillin as the MOST resistant antibiotic across all 4 districts. Confirm susceptibility on culture before use.',
      warningHi:
        'ICAR हरियाणा अध्ययन (IJAnS 2024) में सभी 4 जिलों में पेनिसिलिन सर्वाधिक प्रतिरोधी पाई गई। उपयोग से पहले कल्चर सेंसिटिविटी की पुष्टि करें।',
      sourceId: 'icar_haryana_2024',
    },
    approvedIndicationsEn:
      'First-line ONLY when culture confirms susceptibility (especially Streptococcus spp.).',
    approvedIndicationsHi:
      'केवल तभी प्रथम पंक्ति जब कल्चर में संवेदनशीलता की पुष्टि हो (विशेषतः स्ट्रेप्टोकोकस)।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Beta-lactam allergy; ineffective against Gram-negative coliforms, beta-lactamase-positive Staph, Mycoplasma, and fungi.',
    contraindicationsHi: 'बीटा-लैक्टम एलर्जी; ग्राम-नेगेटिव, बीटा-लैक्टमेज उत्पादक स्टैफ, माइकोप्लाज्मा व फफूंद पर अप्रभावी।',
    sourceIds: ['icar_haryana_2024', 'msd_cattle'],
  },
  {
    id: 'amoxicillin_cloxacillin',
    nameEn: 'Amoxicillin + Cloxacillin',
    nameHi: 'अमोक्सिसिलिन + क्लोक्सासिलिन',
    activeIngredients: ['Amoxicillin', 'Cloxacillin'],
    medicineClass: 'beta_lactam_combo',
    categories: ['intramammary_infusions', 'injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: true,
    routes: ['intramammary', 'injectable'],
    spectrum: {
      gramPositive: true,
      gramNegative: false,
      coliforms: false,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'Penicillin combination (not a cephalosporin+BLI combo). Frequently used in India, though Haryana buffalo studies noted 52.78% resistance.',
      notesHi:
        'पेनिसिलिन संयोजन। भारत में सामान्यतः उपयोग किया जाता है, किंतु हरियाणा के भैंस अध्ययन में 52.78% प्रतिरोध दर्ज किया गया।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    regionalResistanceWarning: {
      species: 'buffalo',
      region: 'Haryana',
      warningEn:
        'Haryana buffalo mastitis study (ICAR IJAnS 2024) reported 52.78% resistance to amoxicillin+cloxacillin. Culture testing advised.',
      warningHi:
        'हरियाणा भैंस अध्ययन (ICAR IJAnS 2024) में अमोक्सिसिलिन+क्लोक्सासिलिन के प्रति 52.78% प्रतिरोध मिला। कल्चर जांच की सलाह है।',
      sourceId: 'icar_buffalo_2024',
    },
    approvedIndicationsEn:
      'Susceptible Gram-positive mastitis (Staphylococcus / Streptococcus) verified by culture or veterinary clinical judgment.',
    approvedIndicationsHi:
      'संवेदनशील ग्राम-पॉजिटिव थनैला (स्टैफिलोकोकस / स्ट्रेप्टोकोकस) के लिए पशु चिकित्सक के विवेक या कल्चर के आधार पर।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Beta-lactam allergy. Limited efficacy against Gram-negative coliforms and MDR strains.',
    contraindicationsHi: 'बीटा-लैक्टम एलर्जी। ग्राम-नेगेटिव कोलीफॉर्म और MDR स्ट्रेन पर सीमित प्रभाव।',
    sourceIds: ['icar_buffalo_2024', 'india_svtg'],
  },
  {
    id: 'oxytetracycline',
    nameEn: 'Oxytetracycline',
    nameHi: 'ऑक्सीटेट्रासाइक्लिन',
    activeIngredients: ['Oxytetracycline'],
    medicineClass: 'tetracycline',
    categories: ['injectable_antibiotics', 'intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'intramammary'],
    spectrum: {
      gramPositive: true,
      gramNegative: true,
      coliforms: false,
      mycoplasma: true,
      fungal: false,
      notesEn:
        'Bacteriostatic broad-spectrum tetracycline. May be considered for Mycoplasma/susceptible bacteria only if supported by lab/vet.',
      notesHi:
        'व्यापक-स्पेक्ट्रम टेट्रासाइक्लिन। केवल प्रयोगशाला/पशु चिकित्सक के समर्थन पर माइकोप्लाज्मा/संवेदनशील जीवाणुओं में विचारणीय।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    approvedIndicationsEn: 'Culture-guided susceptible infections under veterinary supervision.',
    approvedIndicationsHi: 'पशु चिकित्सक की देखरेख में कल्चर-पुष्ट संवेदनशील संक्रमण।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Irritating to udder tissue if misused intramammarily; strictly verify formulation route and milk withdrawal.',
    contraindicationsHi: 'गलत इंट्रामैमरी उपयोग से थन ऊतक में जलन हो सकती है; उत्पाद मार्ग व मिल्क विड्रॉल सत्यापित करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },
  {
    id: 'streptomycin',
    nameEn: 'Streptomycin',
    nameHi: 'स्ट्रेप्टोमाइसिन',
    activeIngredients: ['Streptomycin sulfate'],
    medicineClass: 'aminoglycoside',
    categories: ['injectable_antibiotics', 'intramammary_infusions'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'intramammary'],
    spectrum: {
      gramPositive: false,
      gramNegative: true,
      coliforms: false,
      mycoplasma: false,
      fungal: false,
      notesEn: 'Older aminoglycoside with high resistance reported in Haryana mastitis isolates.',
      notesHi: 'पुरानी अमीनोग्लाइकोसाइड; हरियाणा के थनैला नमूनों में उच्च प्रतिरोध दर्ज।',
    },
    regulatoryStatus: 'allowed_with_vet_rx',
    approvedIndicationsEn: 'Only if confirmed sensitive by laboratory culture/antibiogram.',
    approvedIndicationsHi: 'केवल प्रयोगशाला कल्चर/एंटीबायोग्राम में संवेदनशील पुष्टि होने पर।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Nephrotoxicity/ototoxicity; avoid empiric use where resistance is prevalent.',
    contraindicationsHi: 'गुर्दे/श्रवण विषाक्तता; उच्च प्रतिरोध वाले क्षेत्रों में अनुभवजन्य उपयोग न करें।',
    sourceIds: ['icar_haryana_2024'],
  },

  // ---- ANTI-INFLAMMATORY MEDICINES (NSAIDs — NON-ANTIBIOTIC) ----
  {
    id: 'meloxicam',
    nameEn: 'Meloxicam (NSAID — Anti-inflammatory)',
    nameHi: 'मेलोक्सिकैम (NSAID — सूजन व दर्द रोधी)',
    activeIngredients: ['Meloxicam'],
    medicineClass: 'non_antibiotic_supportive',
    categories: ['anti_inflammatory'],
    isAntibiotic: false,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: {
      gramPositive: false, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false,
      notesEn: 'NOT AN ANTIBIOTIC. NSAID for pain, fever, and inflammation support under veterinary supervision.',
      notesHi: 'एंटीबायोटिक नहीं है। दर्द, बुखार और सूजन के सहायक उपचार के लिए NSAID दवा (पशु चिकित्सक के परामर्श से)।',
    },
    regulatoryStatus: 'non_antibiotic',
    approvedIndicationsEn: 'Supportive analgesia/anti-inflammatory care in acute/toxic mastitis under veterinary supervision.',
    approvedIndicationsHi: 'तीव्र/टॉक्सिक थनैला में सहायक दर्द/सूजन नियंत्रण (पशु चिकित्सक की देखरेख में)।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Use cautiously in severely dehydrated animals; verify Indian product label and withdrawal periods.',
    contraindicationsHi: 'गंभीर निर्जलित पशुओं में सावधानी बरतें; उत्पाद लेबल व विड्रॉल अवधि सत्यापित करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },
  {
    id: 'flunixin',
    nameEn: 'Flunixin Meglumine (NSAID — Anti-inflammatory)',
    nameHi: 'फ्लुनिक्सिन मेग्लुमिन (NSAID — सूजन रोधी)',
    activeIngredients: ['Flunixin meglumine'],
    medicineClass: 'non_antibiotic_supportive',
    categories: ['anti_inflammatory'],
    isAntibiotic: false,
    isCombination: false,
    routes: ['injectable'],
    spectrum: {
      gramPositive: false, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false,
      notesEn: 'NOT AN ANTIBIOTIC. NSAID commonly evaluated for endotoxemia/fever support under veterinary supervision.',
      notesHi: 'एंटीबायोटिक नहीं है। एंडोटॉक्सिमिया व बुखार में सहायक नियंत्रण हेतु NSAID दवा (पशु चिकित्सक के परामर्श से)।',
    },
    regulatoryStatus: 'non_antibiotic',
    approvedIndicationsEn: 'Veterinary-supervised supportive anti-inflammatory care; verify approved Indian route and milk withdrawal.',
    approvedIndicationsHi: 'पशु चिकित्सक द्वारा निर्देशित सहायक सूजन-रोधी देखभाल; अनुमोदित मार्ग व मिल्क विड्रॉल सत्यापित करें।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'GI/renal risk, especially with dehydration or concurrent corticosteroids. Verify exact withdrawal period.',
    contraindicationsHi: 'निर्जलीकरण या स्टेरॉइड के साथ जठरांत्र/गुर्दे का जोखिम। सही विड्रॉल अवधि सत्यापित करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },
  {
    id: 'ketoprofen',
    nameEn: 'Ketoprofen (NSAID — Anti-inflammatory)',
    nameHi: 'कीटोप्रोफेन (NSAID — सूजन रोधी)',
    activeIngredients: ['Ketoprofen'],
    medicineClass: 'non_antibiotic_supportive',
    categories: ['anti_inflammatory'],
    isAntibiotic: false,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: {
      gramPositive: false, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false,
      notesEn: 'NOT AN ANTIBIOTIC. NSAID supportive anti-inflammatory medicine only.',
      notesHi: 'एंटीबायोटिक नहीं है। केवल सहायक सूजन-रोधी NSAID दवा।',
    },
    regulatoryStatus: 'non_antibiotic',
    approvedIndicationsEn: 'Supportive anti-inflammatory/analgesic use under veterinary supervision.',
    approvedIndicationsHi: 'पशु चिकित्सक की देखरेख में सहायक सूजन/दर्द-रोधी उपयोग।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Avoid with concurrent NSAIDs or corticosteroids; check hydration and product label.',
    contraindicationsHi: 'अन्य NSAID या स्टेरॉइड के साथ न दें; जलयोजन व लेबल सत्यापित करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },

  // ---- STEROIDS (CORTICOSTEROIDS — NOT ANTIBIOTICS) ----
  {
    id: 'prednisolone',
    nameEn: 'Prednisolone (Steroid — Not Antibiotic)',
    nameHi: 'प्रेडनिसोलोन (स्टेरॉइड — एंटीबायोटिक नहीं)',
    activeIngredients: ['Prednisolone'],
    medicineClass: 'corticosteroid',
    categories: ['steroids'],
    isAntibiotic: false,
    isCombination: false,
    isCoreRequested: true,
    routes: ['intramammary', 'injectable', 'oral'],
    spectrum: {
      gramPositive: false,
      gramNegative: false,
      coliforms: false,
      mycoplasma: false,
      fungal: false,
      notesEn:
        'NOT AN ANTIBIOTIC. Corticosteroid / anti-inflammatory agent only. Has zero antibacterial activity and must NEVER be treated as a standalone antibacterial treatment.',
      notesHi:
        'यह एंटीबायोटिक नहीं है। यह केवल कॉर्टिकोस्टेरॉइड / सूजन-रोधी दवा है। इसमें जीवाणुरोधी क्षमता नहीं होती और इसे अकेले जीवाणु उपचार नहीं माना जाना चाहिए।',
    },
    regulatoryStatus: 'non_antibiotic',
    approvedIndicationsEn:
      'Adjunctive anti-inflammatory support ONLY under veterinary supervision when indicated.',
    approvedIndicationsHi:
      'केवल पशु चिकित्सक की देखरेख में सहायक सूजन-रोधी उपयोग।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn:
      'Corticosteroids suppress local/systemic immunity and can worsen bacterial/fungal infection or trigger abortion in late pregnancy. NEVER use alone for bacterial mastitis.',
    contraindicationsHi:
      'कॉर्टिकोस्टेरॉइड रोग-प्रतिरोधक क्षमता कम करते हैं और जीवाणु/फफूंद संक्रमण बढ़ा सकते हैं या अंतिम गर्भावस्था में गर्भपात करा सकते हैं। जीवाणु थनैला में कभी अकेले उपयोग न करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },
  {
    id: 'dexamethasone',
    nameEn: 'Dexamethasone (Steroid — Not Antibiotic)',
    nameHi: 'डेक्सामेथासोन (स्टेरॉइड — एंटीबायोटिक नहीं)',
    activeIngredients: ['Dexamethasone'],
    medicineClass: 'corticosteroid',
    categories: ['steroids'],
    isAntibiotic: false,
    isCombination: false,
    routes: ['injectable'],
    spectrum: {
      gramPositive: false, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false,
      notesEn: 'NOT AN ANTIBIOTIC. Potent corticosteroid with significant immunosuppression and late-pregnancy abortion risk.',
      notesHi: 'एंटीबायोटिक नहीं है। शक्तिशाली कॉर्टिकोस्टेरॉइड — रोग-प्रतिरोधक क्षमता घटाता है और अंतिम गर्भावस्था में गर्भपात का जोखिम।',
    },
    regulatoryStatus: 'non_antibiotic',
    approvedIndicationsEn: 'Veterinary emergency/shock consideration ONLY — never a standalone mastitis treatment.',
    approvedIndicationsHi: 'केवल पशु चिकित्सक के विवेक पर आपातकालीन स्थिति में — अकेले थनैला का इलाज नहीं।',
    verifiedProductDoseAndDuration: null,
    verifiedMilkWithdrawal: null,
    verifiedMeatWithdrawal: null,
    contraindicationsEn: 'Contraindicated in late pregnancy, fungal infection, and unsupervised bacterial mastitis.',
    contraindicationsHi: 'अंतिम गर्भावस्था, फफूंद संक्रमण व बिना देखरेख जीवाणु थनैला में निषिद्ध।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },

  // ---- PROHIBITED / INELIGIBLE IN INDIA (INTERNAL COMPLIANCE BLOCKING & HISTORICAL LABELING ONLY!) ----
  // Never displayed as selectable treatment recommendations or named in Step 3 recommendation UI.
  {
    id: 'ceftriaxone_tazobactam',
    nameEn: 'Ceftriaxone + Tazobactam',
    nameHi: 'सेफ्ट्रियाक्सोन + टैज़ोबैक्टम',
    activeIngredients: ['Ceftriaxone', 'Tazobactam'],
    medicineClass: 'cephalosporin_bl_combo',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: true,
    routes: ['injectable'],
    spectrum: { gramPositive: true, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_so_3224e',
    approvedIndicationsEn: '',
    approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['gazette_so_3224e'],
  },
  {
    id: 'cefoperazone_sulbactam',
    nameEn: 'Cefoperazone + Sulbactam',
    nameHi: 'सेफोपेराजोन + सल्बैक्टम',
    activeIngredients: ['Cefoperazone', 'Sulbactam'],
    medicineClass: 'cephalosporin_bl_combo',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: true,
    routes: ['injectable'],
    spectrum: { gramPositive: true, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_so_3224e',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['gazette_so_3224e'],
  },
  {
    id: 'colistin',
    nameEn: 'Colistin',
    nameHi: 'कोलिस्टिन',
    activeIngredients: ['Colistin sulfate'],
    medicineClass: 'polymyxin',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: { gramPositive: false, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_other_india',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['india_colistin_ban'],
  },
  {
    id: 'chloramphenicol',
    nameEn: 'Chloramphenicol',
    nameHi: 'क्लोरैम्फेनिकोल',
    activeIngredients: ['Chloramphenicol'],
    medicineClass: 'amphenicol',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: { gramPositive: true, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_other_india',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['india_fssai_residues'],
  },
  {
    id: 'meropenem',
    nameEn: 'Meropenem',
    nameHi: 'मेरोपेनेम',
    activeIngredients: ['Meropenem'],
    medicineClass: 'carbapenem',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable'],
    spectrum: { gramPositive: true, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_so_3224e',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['gazette_so_3224e'],
  },
  {
    id: 'vancomycin',
    nameEn: 'Vancomycin',
    nameHi: 'वैनकोमाइसिन',
    activeIngredients: ['Vancomycin'],
    medicineClass: 'glycopeptide',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable'],
    spectrum: { gramPositive: true, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_so_3224e',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['gazette_so_3224e'],
  },
  {
    id: 'fosfomycin',
    nameEn: 'Fosfomycin',
    nameHi: 'फोस्फोमाइसिन',
    activeIngredients: ['Fosfomycin'],
    medicineClass: 'phosphonic_acid',
    categories: ['injectable_antibiotics'],
    isAntibiotic: true,
    isCombination: false,
    routes: ['injectable', 'oral'],
    spectrum: { gramPositive: true, gramNegative: true, coliforms: true, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
    regulatoryStatus: 'prohibited_so_3224e',
    approvedIndicationsEn: '', approvedIndicationsHi: '',
    verifiedProductDoseAndDuration: null, verifiedMilkWithdrawal: null, verifiedMeatWithdrawal: null,
    contraindicationsEn: '', contraindicationsHi: '',
    sourceIds: ['gazette_so_3224e'],
  },
];

export function getMedicineById(id) {
  return MEDICINES.find((m) => m.id === id);
}

export function getMedicinesByCategory(categoryId, list = MEDICINES) {
  return list.filter((m) => Array.isArray(m.categories) && m.categories.includes(categoryId));
}

export function formatMedicineName(idOrCustom, lang = 'en') {
  if (!idOrCustom) return '';
  if (String(idOrCustom).startsWith('custom:')) {
    return String(idOrCustom).slice(7);
  }
  const med = getMedicineById(idOrCustom);
  if (!med) return String(idOrCustom);
  return lang === 'hi' ? med.nameHi : med.nameEn;
}
