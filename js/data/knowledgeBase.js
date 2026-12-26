export const DISEASE_KNOWLEDGE_BASE = {
  subclinical_mastitis: {
    id: 'subclinical_mastitis',
    nameEn: 'Suspected Subclinical Mastitis',
    nameHi: 'संदिग्ध सबक्लीनिकल (छिपा हुआ) थनैला',
    category: 'subclinical',
    summaryEn:
      'No obvious visual milk/udder inflammation, or only subtle drop in milk yield. Cannot be confirmed visually — screening with California Mastitis Test (CMT) or Somatic Cell Count (SCC) is required.',
    summaryHi:
      'दूध या थन में स्पष्ट सूजन/बदलाव नहीं दिखता, या केवल दूध उत्पादन में गिरावट होती है। केवल देखकर पुष्टि नहीं हो सकती — CMT या सोमैटिक सेल काउंट (SCC) जांच आवश्यक है।',
    nextStepEn:
      'Perform quarter-wise CMT or laboratory SCC before deciding on any antimicrobial therapy. Review milking hygiene and teat dipping.',
    nextStepHi:
      'किसी भी एंटीबायोटिक निर्णय से पहले प्रत्येक थन का CMT या SCC कराएं। दुहाई स्वच्छता और टीट डिपिंग की समीक्षा करें।',
    sourceIds: ['msd_cattle', 'india_svtg', 'icar_buffalo_2024'],
  },
  clinical_mastitis: {
    id: 'clinical_mastitis',
    nameEn: 'Clinical Mastitis (Mild–Moderate)',
    nameHi: 'क्लीनिकल (प्रत्यक्ष) थनैला (हल्का–मध्यम)',
    category: 'active_clinical',
    summaryEn:
      'Visible abnormalities in milk (clots, flakes, watery/discolored secretion) and/or localized quarter inflammation without life-threatening systemic collapse.',
    summaryHi:
      'दूध में दृश्य असामान्यता (थक्के, छछड़े, पानी जैसा/रंग बदला दूध) और/या स्थानीय थन सूजन, बिना गंभीर संपूर्ण-शारीरिक संकट के।',
    nextStepEn:
      'Collect an aseptic milk sample for culture & antibiotic sensitivity BEFORE starting antibiotics. Strip affected quarter gently and consult a veterinarian.',
    nextStepHi:
      'एंटीबायोटिक शुरू करने से पहले कल्चर व सेंसिटिविटी के लिए स्वच्छ दूध नमूना लें। प्रभावित थन को धीरे-धीरे खाली करें और पशु चिकित्सक से परामर्श लें।',
    sourceIds: ['msd_cattle', 'msd_overview', 'india_svtg'],
  },
  acute_mastitis: {
    id: 'acute_mastitis',
    nameEn: 'Acute Clinical Mastitis',
    nameHi: 'तीव्र (एक्यूट) क्लीनिकल थनैला',
    category: 'active_clinical',
    summaryEn:
      'Rapid-onset active mammary gland inflammation (often ≤72 hours) with prominent swelling, heat, pain, hardness, abnormal milk, and/or fever or reduced appetite.',
    summaryHi:
      'तेजी से शुरू होने वाला सक्रिय थन संक्रमण (प्रायः ≤72 घंटे), जिसमें स्पष्ट सूजन, गर्मी, दर्द, कठोरता, असामान्य दूध और/या बुखार या भूख में कमी होती है।',
    nextStepEn:
      'Prompt veterinary examination required. Aseptic sample for culture/sensitivity, supportive anti-inflammatory/fluid assessment, and targeted therapy only after veterinary evaluation.',
    nextStepHi:
      'तुरंत पशु चिकित्सक की जांच आवश्यक। कल्चर/सेंसिटिविटी हेतु नमूना लें और चिकित्सकीय मूल्यांकन के बाद ही लक्षित उपचार करें।',
    sourceIds: ['msd_cattle', 'msd_overview', 'india_svtg'],
  },
  chronic_mastitis: {
    id: 'chronic_mastitis',
    nameEn: 'Chronic Mastitis',
    nameHi: 'जीर्ण (क्रॉनिक) थनैला',
    category: 'active_clinical',
    summaryEn:
      'Long-standing (>7 days or ongoing) mastitis with persistent or intermittent abnormal milk, reduced yield, and progressive induration/hardening of the quarter.',
    summaryHi:
      'लंबे समय (>7 दिन) से चलने वाला थनैला, जिसमें बार-बार या लगातार दूध में खराबी, उत्पादन में गिरावट और थन का धीरे-धीरे कड़ा होना शामिल है।',
    nextStepEn:
      'Strongly recommend milk culture & antibiogram. Chronic infections (especially S. aureus / Mycoplasma) respond poorly to repeated blind antibiotics.',
    nextStepHi:
      'कल्चर व एंटीबायोग्राम की सख्त सलाह दी जाती है। जीर्ण संक्रमण (विशेषकर स्टैफ. ऑरियस / माइकोप्लाज्मा) बार-बार अंधे एंटीबायोटिक उपचार से ठीक नहीं होते।',
    sourceIds: ['msd_overview', 'icar_haryana_2024', 'icar_buffalo_2024'],
  },
  recurrent_mastitis: {
    id: 'recurrent_mastitis',
    nameEn: 'Recurrent Mastitis',
    nameHi: 'बार-बार होने वाला (रिकरेंट) थनैला',
    category: 'active_clinical',
    summaryEn:
      'Repeated clinical episodes or relapse following previous partial improvement or failed antibiotic therapy. High risk of antimicrobial resistance or walled-off infection.',
    summaryHi:
      'पिछले आंशिक सुधार या असफल एंटीबायोटिक उपचार के बाद दोबारा थनैला होना। इसमें दवा-प्रतिरोध (AMR) या छिपे हुए जीर्ण संक्रमण का उच्च जोखिम होता है।',
    nextStepEn:
      'STOP empirical antibiotic rotation. Perform culture & antibiotic sensitivity (including fungal/Mycoplasma screening if indicated) and review prior animal treatment history.',
    nextStepHi:
      'अनुमान के आधार पर एंटीबायोटिक बदलना बंद करें। कल्चर व सेंसिटिविटी (जरूरत पड़ने पर फफूंद/माइकोप्लाज्मा जांच) कराएं और पिछला इलाज रिकॉर्ड देखें।',
    sourceIds: ['icar_haryana_2024', 'icar_buffalo_2024', 'msd_cattle'],
  },
  severe_toxic_mastitis: {
    id: 'severe_toxic_mastitis',
    nameEn: 'Severe Toxic Mastitis (EMERGENCY)',
    nameHi: 'गंभीर टॉक्सिक थनैला (आपातकाल)',
    category: 'emergency',
    summaryEn:
      'Life-threatening systemic illness (endotoxemia/sepsis) accompanying severe mastitis — fever, complete appetite loss, severe weakness, dehydration, or recumbency. Often associated with Gram-negative coliforms (E. coli / Klebsiella).',
    summaryHi:
      'गंभीर थनैला के साथ जीवन-संकटपूर्ण शारीरिक बीमारी (एंडोटॉक्सिमिया/सेप्सिस) — तेज बुखार, पूर्ण भूख बंद, अत्यधिक कमजोरी, निर्जलीकरण या पशु का बैठ जाना। प्रायः ई. कोलाई/क्लेबसिएला से संबद्ध।',
    nextStepEn:
      'URGENT VETERINARY EMERGENCY! Immediate stabilization is critical (IV fluids/electrolytes, veterinary NSAID/anti-inflammatory assessment, frequent stripping, systemic antimicrobial evaluation based on veterinary judgment).',
    nextStepHi:
      'तत्काल पशु चिकित्सा आपातकाल! जीवन रक्षा हेतु तुरंत चिकित्सकीय हस्तक्षेप (IV फ्लूइड/इलेक्ट्रोलाइट्स, सूजन-रोधी उपचार, बार-बार थन खाली करना व सिस्टमिक उपचार) आवश्यक है।',
    sourceIds: ['msd_cattle', 'msd_overview', 'india_svtg'],
  },
  gangrenous_mastitis: {
    id: 'gangrenous_mastitis',
    nameEn: 'Suspected Gangrenous Mastitis (EMERGENCY)',
    nameHi: 'संदिग्ध गैंग्रीनस (सड़न वाला) थनैला (आपातकाल)',
    category: 'emergency',
    summaryEn:
      'Severe ischemic/necrotic mastitis characterized by cold, blue/purple/black discolored udder or teat skin, watery/brown/bloody discharge, and profound toxemia or recumbency.',
    summaryHi:
      'रक्त आपूर्ति रुकने व ऊतक सड़न वाला अत्यंत गंभीर थनैला — ठंडा या नीला/काला पड़ता थन, खून जैसा/भूरा पानीदार स्राव और गंभीर टॉक्सिमिया/पशु का लेटना।',
    nextStepEn:
      'IMMEDIATE EMERGENCY VETERINARY INTERVENTION REQUIRED. Poor prognosis for the affected quarter. Intramammary tubes alone are completely inadequate — aggressive supportive care, IV fluids, systemic therapy, and surgical/salvage evaluation may be needed.',
    nextStepHi:
      'तुरंत आपातकालीन पशु चिकित्सा सहायता आवश्यक! प्रभावित थन का पूर्वानुमान खराब होता है। केवल ट्यूब उपचार पूरी तरह अपर्याप्त है — गहन सहायक देखभाल व सिस्टमिक उपचार जरूरी है।',
    sourceIds: ['msd_overview', 'msd_cattle', 'india_svtg'],
  },
  fibrosis_chronic_damage: {
    id: 'fibrosis_chronic_damage',
    nameEn: 'Chronic Udder Fibrosis / Structural Tissue Damage',
    nameHi: 'थन का फाइब्रोसिस / स्थायी ऊतक क्षति',
    category: 'chronic_damage',
    summaryEn:
      'Permanent scar tissue replacement (fibrosis, hard/indurated/shrunken quarter, markedly reduced milk) WITHOUT signs of active acute inflammation or abnormal secretion. Antibiotics CANNOT reverse scar tissue.',
    summaryHi:
      'सक्रिय सूजन या असामान्य दूध के बिना थन में स्थायी गांठ/कठोरता/सिकुड़न और कम दूध उत्पादन। एंटीबायोटिक दवाएं इस स्थायी स्कार ऊतक को ठीक नहीं कर सकतीं।',
    nextStepEn:
      'Verify with CMT/SCC and culture to rule out concurrent hidden infection. Avoid unnecessary repeated antibiotics on purely fibrotic quarters.',
    nextStepHi:
      'किसी छिपे संक्रमण को जांचने के लिए CMT/SCC व कल्चर कराएं। केवल फाइब्रोसिस वाले थन पर अनावश्यक एंटीबायोटिक न दें।',
    sourceIds: ['msd_overview', 'msd_cattle'],
  },
  mixed_infection_suspected: {
    id: 'mixed_infection_suspected',
    nameEn: 'Possible Mixed Infection / Uncertain Mastitis',
    nameHi: 'संभावित मिश्रित संक्रमण / अनिश्चित थनैला',
    category: 'active_clinical',
    summaryEn:
      'Overlapping or atypical clinical findings (or laboratory mixed growth) involving more than one possible pathogen group. Regional Haryana studies document mixed infections in a substantial share of referred cases.',
    summaryHi:
      'ओवरलैपिंग या असामान्य नैदानिक लक्षण (या लैब में मिश्रित वृद्धि) जो एक से अधिक संभावित रोगाणु समूह दर्शाते हैं। हरियाणा के अध्ययनों में मिश्रित संक्रमण भी दर्ज हैं।',
    nextStepEn:
      'Perform aseptic quarter milk culture and antibiotic sensitivity testing before choosing targeted therapy.',
    nextStepHi:
      'लक्षित उपचार चुनने से पहले स्वच्छ दूध नमूने का कल्चर व सेंसिटिविटी टेस्ट कराएं।',
    sourceIds: ['msd_cattle', 'icar_haryana_2024'],
  },
  insufficient_information: {
    id: 'insufficient_information',
    nameEn: 'Insufficient Clinical Information',
    nameHi: 'अपर्याप्त नैदानिक जानकारी',
    category: 'incomplete',
    summaryEn:
      'Information from four independent clinical groups (Milk appearance, Udder examination, General condition, and Pattern/Duration/Affected quarters) is required before generating a preliminary pathogen assessment.',
    summaryHi:
      'प्रारंभिक रोगाणु अनुमान से पहले चार स्वतंत्र नैदानिक समूहों (दूध का रंग-रूप, थन की जांच, सामान्य स्थिति, और पैटर्न/अवधि/प्रभावित थन) की जानकारी आवश्यक है।',
    nextStepEn:
      'Return to Step 1 and complete the missing examination groups. If the animal shows emergency signs (recumbency, marked dehydration, severe weakness, cold/discolored udder skin, or rapid deterioration), report them immediately for the emergency pathway.',
    nextStepHi:
      'चरण 1 पर लौटें और छूटी हुई जांच श्रेणियां भरें। यदि पशु में आपातकालीन लक्षण हों तो उन्हें तुरंत दर्ज करें।',
    sourceIds: ['msd_cattle', 'india_svtg'],
  },
};

