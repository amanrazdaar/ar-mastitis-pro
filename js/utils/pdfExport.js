import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { RESEARCH_SOURCES } from '../data/researchSources.js';
import {
  VERIFY_PRODUCT_MSG_EN,
  VERIFY_PRODUCT_MSG_HI,
  formatMedicineName,
} from '../data/medicines.js';
import { getTranslations } from '../i18n/index.js';

/**
 * Pure-JS PDF 1.4 generator using direct HTML5 Canvas 2D multi-page A4 rendering.
 *
 * WHY THIS REPLACES SVG <foreignObject>:
 * - Android Chrome frequently blocks/taints SVG foreignObject with embedded data URLs,
 *   causing silent blank exports or fallback print popups.
 * - Direct Canvas 2D (`ctx.fillText` + `ctx.drawImage`) uses the browser's native
 *   HarfBuzz text shaper, so Devanagari Hindi conjuncts and matras render accurately,
 *   and embeds JPEG streams into a REAL `%PDF-1.4` binary with exact xref byte offsets.
 */

const PAGE_W_PX = 1240; // ~150 DPI A4 width
const PAGE_H_PX = 1754; // ~150 DPI A4 height
const MARGIN = 68;
const CONTENT_W = PAGE_W_PX - MARGIN * 2;
const FONT_FAMILY = '"Noto Sans Devanagari", "Noto Sans", "FreeSans", "Roboto", "DejaVu Sans", sans-serif';

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = src;
  });
}

function base64ToUint8(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function concatBytes(chunks) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

function buildPdfFromJpegs(pages) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [0]; // obj 0 free
  let cursor = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    cursor += bytes.length;
  };
  const pushStr = (s) => pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const numPages = pages.length;
  // Obj 1: Catalog, Obj 2: Pages
  // Per page i (0..N-1): imageObj = 3 + i*3, contentObj = 4 + i*3, pageObj = 5 + i*3
  const pageObjIds = [];
  for (let i = 0; i < numPages; i++) pageObjIds.push(5 + i * 3);

  const startObj = (id) => {
    offsets[id] = cursor;
    pushStr(`${id} 0 obj\n`);
  };

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushStr(`<< /Type /Pages /Count ${numPages} /Kids [ ${pageObjIds.map((id) => `${id} 0 R`).join(' ')} ] >>\nendobj\n`);

  const ptW = 595.28;
  const ptH = 841.89;

  for (let i = 0; i < numPages; i++) {
    const pg = pages[i];
    const imgId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const pageId = 5 + i * 3;
    const jpegBytes = base64ToUint8(pg.jpegBase64);

    startObj(imgId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${pg.width} /Height ${pg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    const streamStr = `q\n${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm\n/Im${i} Do\nQ\n`;
    const streamBytes = enc.encode(streamStr);
    startObj(contentId);
    pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
    pushBytes(streamBytes);
    pushStr('endstream\nendobj\n');

    startObj(pageId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] /Resources << /XObject << /Im${i} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  }

  const totalObjs = 2 + numPages * 3 + 1;
  const xrefPos = cursor;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  return new Blob([concatBytes(chunks)], { type: 'application/pdf' });
}

class PdfCanvasBuilder {
  constructor(logoImg, lang, caseNumber) {
    this.logoImg = logoImg;
    this.lang = lang;
    this.caseNumber = caseNumber;
    this.canvases = [];
    this.y = MARGIN;
    this.newPage();
  }

  newPage() {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W_PX;
    canvas.height = PAGE_H_PX;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W_PX, PAGE_H_PX);
    this.canvases.push(canvas);
    this.ctx = ctx;
    this.y = MARGIN;

    if (this.canvases.length === 1) {
      this.drawHeader();
    } else {
      ctx.fillStyle = '#0F4C81';
      ctx.fillRect(MARGIN, 34, CONTENT_W, 3);
      ctx.fillStyle = '#475569';
      ctx.font = `600 18px ${FONT_FAMILY}`;
      ctx.fillText(`AR Mastitis Pro · ${this.caseNumber} (${this.lang === 'hi' ? 'पृष्ठ' : 'Page'} ${this.canvases.length})`, MARGIN, 62);
      this.y = 86;
    }
  }

  ensureSpace(needed) {
    if (this.y + needed > PAGE_H_PX - 86) {
      this.newPage();
    }
  }

  drawHeader() {
    const ctx = this.ctx;
    ctx.fillStyle = '#0F4C81';
    ctx.fillRect(MARGIN, this.y, CONTENT_W, 118);
    ctx.fillStyle = '#0D9488';
    ctx.fillRect(MARGIN, this.y + 112, CONTENT_W, 8);

    if (this.logoImg) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(MARGIN + 18, this.y + 16, 82, 82);
      ctx.drawImage(this.logoImg, MARGIN + 22, this.y + 20, 74, 74);
    }

    const tx = this.logoImg ? MARGIN + 118 : MARGIN + 24;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 34px ${FONT_FAMILY}`;
    ctx.fillText('AR MASTITIS PRO', tx, this.y + 54);
    ctx.font = `500 20px ${FONT_FAMILY}`;
    ctx.fillStyle = '#E0F2FE';
    ctx.fillText(
      this.lang === 'hi' ? 'स्मार्ट थनैला निदान एवं उपचार निर्णय-सहायता रिपोर्ट' : 'Smart Mastitis Diagnosis & Treatment Decision-Support Report',
      tx,
      this.y + 88
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.fillText(this.caseNumber || '', MARGIN + CONTENT_W - 22, this.y + 56);
    ctx.textAlign = 'left';

    this.y += 144;
  }

  wrapText(text, maxW, font) {
    const ctx = this.ctx;
    ctx.font = font;
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const w of words) {
      if (!w) continue;
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [''];
  }

  section(title) {
    this.ensureSpace(72);
    const ctx = this.ctx;
    this.y += 10;
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(MARGIN, this.y, CONTENT_W, 38);
    ctx.fillStyle = '#0F4C81';
    ctx.fillRect(MARGIN, this.y, 7, 38);
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.fillText(title, MARGIN + 20, this.y + 27);
    this.y += 50;
  }

  paragraph(text, opts = {}) {
    const {
      font = `400 20px ${FONT_FAMILY}`,
      color = '#1E293B',
      lineH = 29,
      indent = 0,
      gapAfter = 6,
    } = opts;
    const lines = this.wrapText(text, CONTENT_W - indent, font);
    for (const ln of lines) {
      this.ensureSpace(lineH + 6);
      this.ctx.font = font;
      this.ctx.fillStyle = color;
      this.ctx.fillText(ln, MARGIN + indent, this.y + 18);
      this.y += lineH;
    }
    this.y += gapAfter;
  }

  kvRow(label, value) {
    const labelW = 280;
    const valLines = this.wrapText(String(value || '—'), CONTENT_W - labelW - 24, `500 19px ${FONT_FAMILY}`);
    const rowH = Math.max(32, valLines.length * 26 + 10);
    this.ensureSpace(rowH + 6);
    const ctx = this.ctx;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN, this.y, CONTENT_W, rowH);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(MARGIN + 1, this.y + 1, labelW, rowH - 2);

    ctx.fillStyle = '#334155';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.fillText(label, MARGIN + 12, this.y + 23);

    ctx.fillStyle = '#0F172A';
    ctx.font = `500 19px ${FONT_FAMILY}`;
    valLines.forEach((ln, i) => {
      ctx.fillText(ln, MARGIN + labelW + 14, this.y + 23 + i * 26);
    });
    this.y += rowH;
  }

  callout(title, lines, bg, border, fg) {
    const bodyLines = [];
    for (const l of lines) {
      bodyLines.push(...this.wrapText(l, CONTENT_W - 44, `400 18px ${FONT_FAMILY}`));
    }
    const boxH = 44 + bodyLines.length * 25 + 14;
    this.ensureSpace(boxH + 10);
    const ctx = this.ctx;
    ctx.fillStyle = bg;
    ctx.fillRect(MARGIN, this.y, CONTENT_W, boxH);
    ctx.fillStyle = border;
    ctx.fillRect(MARGIN, this.y, 8, boxH);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN, this.y, CONTENT_W, boxH);

    ctx.fillStyle = fg;
    ctx.font = `800 20px ${FONT_FAMILY}`;
    ctx.fillText(title, MARGIN + 22, this.y + 28);
    ctx.font = `400 18px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1E293B';
    bodyLines.forEach((ln, i) => {
      ctx.fillText(ln, MARGIN + 22, this.y + 56 + i * 25);
    });
    this.y += boxH + 12;
  }

  drawPhotoPair(photo1Img, photo2Img, lbl1, lbl2) {
    if (!photo1Img && !photo2Img) return;
    const boxH = 300;
    this.ensureSpace(boxH + 54);
    const ctx = this.ctx;
    const gap = 24;
    const boxW = (CONTENT_W - gap) / 2;

    const drawOne = (img, x, lbl) => {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, this.y, boxW, boxH);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(x + 1, this.y + 1, boxW - 2, boxH - 2);
      if (img) {
        const pad = 10;
        const maxW = boxW - pad * 2;
        const maxH = boxH - 46;
        const scale = Math.min(maxW / img.width, maxH / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (boxW - dw) / 2, this.y + 10 + (maxH - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.font = `500 18px ${FONT_FAMILY}`;
        ctx.fillText('—', x + boxW / 2 - 8, this.y + boxH / 2);
      }
      ctx.fillStyle = '#334155';
      ctx.font = `600 17px ${FONT_FAMILY}`;
      ctx.fillText(lbl, x + 12, this.y + boxH - 12);
    };

    drawOne(photo1Img, MARGIN, lbl1);
    drawOne(photo2Img, MARGIN + boxW + gap, lbl2);
    this.y += boxH + 16;
  }

  finish() {
    const total = this.canvases.length;
    this.canvases.forEach((canvas, idx) => {
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(MARGIN, PAGE_H_PX - 62);
      ctx.lineTo(MARGIN + CONTENT_W, PAGE_H_PX - 62);
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      ctx.font = `500 15px ${FONT_FAMILY}`;
      ctx.fillText(
        this.lang === 'hi'
          ? `AR Mastitis Pro · केवल पशु चिकित्सकीय निर्णय-सहायता दस्तावेज़ · पृष्ठ ${idx + 1}/${total}`
          : `AR Mastitis Pro · Clinical Decision-Support Document Only · Page ${idx + 1}/${total}`,
        MARGIN,
        PAGE_H_PX - 36
      );
    });
    return this.canvases.map((c) => {
      const dataUrl = c.toDataURL('image/jpeg', 0.84);
      return {
        width: c.width,
        height: c.height,
        jpegBase64: dataUrl.split(',')[1],
      };
    });
  }
}

export async function generateCasePdfBlob(record, lang = 'en', mode = 'vet') {
  const t = getTranslations(lang);
  const isHi = lang === 'hi';
  const d = record.diagnosis || {};
  const tx = record.treatmentPlan || {};
  const verifyMsg = isHi ? VERIFY_PRODUCT_MSG_HI : VERIFY_PRODUCT_MSG_EN;
  const disease = DISEASE_KNOWLEDGE_BASE[d.primaryCondition];

  const [logoImg, p1Img, p2Img] = await Promise.all([
    loadImage('./public/logo.png'),
    loadImage(record.symptoms?.milkPhoto1?.dataUrl),
    loadImage(record.symptoms?.milkPhoto2?.dataUrl),
  ]);

  const b = new PdfCanvasBuilder(logoImg, lang, record.caseNumber);

  // Emergency Banner
  if (d.isEmergency || d.emergencyOverride) {
    b.callout(
      isHi ? 'आपातकालीन पशु चिकित्सा चेतावनी' : 'URGENT VETERINARY EMERGENCY',
      isHi ? tx.emergencyWarningsHi || [] : tx.emergencyWarningsEn || [],
      '#FEE2E2',
      '#DC2626',
      '#991B1B'
    );
  }

  // 1. Animal & Case Metadata
  b.section(isHi ? '1. पशु एवं केस विवरण' : '1. Animal & Case Details');
  const examDate = new Date(record.createdAt || Date.now()).toLocaleString(isHi ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  b.kvRow(t.caseIdLabel, record.caseNumber);
  b.kvRow(t.examDateLabel, examDate);
  b.kvRow(t.animalId, record.animal?.animalId || '—');
  b.kvRow(t.species, record.animal?.species === 'buffalo' ? t.buffalo : t.cow);
  b.kvRow(t.stateRegionLabel, record.animal?.state || 'Haryana');
  b.kvRow(t.durationLabel, t[`dur_${record.symptoms?.duration}`] || record.symptoms?.duration || '—');
  b.kvRow(t.resultStatusLabel, d.resultStatus || 'TENTATIVE');
  b.kvRow(t.confidenceCategoryLabel, t[`conf_${d.confidenceCategory}`] || d.confidenceCategory || '—');

  // 2. Clinical Observations
  b.section(isHi ? '2. नैदानिक लक्षण एवं जांच' : '2. Clinical Examination');
  const fmtList = (arr, prefix) => (arr || []).map((id) => t[`${prefix}${id}`] || id).join(', ') || '—';
  b.kvRow(t.milkAppearanceTitle, fmtList(record.symptoms?.milkAppearance, 'mk_'));
  b.kvRow(t.udderSymptomsTitle, fmtList(record.symptoms?.udderSymptoms, 'ud_'));
  b.kvRow(t.generalConditionTitle, fmtList(record.symptoms?.generalCondition, 'gc_'));
  b.kvRow(t.quartersTitle, fmtList(record.symptoms?.affectedQuarters, 'q_'));

  // 3. Diagnostic Assessment
  b.section(isHi ? '3. नैदानिक आकलन' : '3. Diagnostic Assessment');
  b.kvRow(t.mostLikelyCondition, disease ? (isHi ? disease.nameHi : disease.nameEn) : d.primaryCondition);
  b.kvRow(t.clinicalSeverity, t[`sev_${d.severity}`] || d.severity);
  b.kvRow(t.suspectedPathogen, t[`pg_${d.suspectedPathogen}`] || d.suspectedPathogen || '—');
  if (d.differentials?.length) {
    const diffText = d.differentials
      .map((x) => {
        const df = DISEASE_KNOWLEDGE_BASE[x.diseaseId];
        return `${df ? (isHi ? df.nameHi : df.nameEn) : x.diseaseId} (${isHi ? x.reasonHi : x.reasonEn})`;
      })
      .join(' | ');
    b.kvRow(t.differentialDiagnosis, diffText);
  }
  if (d.recommendedInvestigations?.length) {
    b.kvRow(
      t.recommendedInvestigations,
      d.recommendedInvestigations.map((id) => t[id] || id).join('; ')
    );
  }

  // 4. Decision-Support Options (Vet Mode ONLY — never expose Rx cards in Farmer Mode!)
  if (mode === 'vet') {
    b.section(isHi ? '4. संभावित एंटीबायोटिक विकल्प (केवल चिकित्सक समीक्षा हेतु)' : '4. Decision-Support Antibiotic Options (Vet Review Only)');
    b.paragraph(isHi ? tx.summaryHi : tx.summaryEn, { font: `600 19px ${FONT_FAMILY}`, color: '#0F4C81' });

    if (tx.recommendations?.length) {
      tx.recommendations.forEach((rec, i) => {
        const lines = [
          `${isHi ? 'सक्रिय घटक' : 'Active Ingredients'}: ${(rec.activeIngredients || []).join(' + ') || '—'}`,
          `${isHi ? 'मार्ग' : 'Route'}: ${t[`rt_${rec.route}`] || rec.route}`,
          `${isHi ? 'कारण' : 'Reason'}: ${isHi ? rec.rationaleHi : rec.rationaleEn}`,
          `${isHi ? 'खुराक व अवधि' : 'Dose & Duration'}: ${isHi ? rec.doseAndDurationHi : rec.doseAndDurationEn}`,
          `${isHi ? 'दूध विड्रॉल अवधि' : 'Milk Withdrawal'}: ${isHi ? rec.milkWithdrawalHi : (rec.milkWithdrawalEn || verifyMsg)}`,
          `${isHi ? 'मांस विड्रॉल अवधि' : 'Meat Withdrawal'}: ${isHi ? rec.meatWithdrawalHi : (rec.meatWithdrawalEn || verifyMsg)}`,
        ];
        b.callout(
          `${i === 0 ? (isHi ? 'पहला संभावित विकल्प' : 'TOP POSSIBLE CHOICE') : (isHi ? 'दूसरा संभावित विकल्प' : 'SECOND POSSIBLE CHOICE')}: ${isHi ? rec.medicineNameHi : rec.medicineName}`,
          lines,
          '#F0FDFA',
          '#0D9488',
          '#0F766E'
        );
      });
    } else {
      b.paragraph(isHi ? (tx.whyNotTwoChoicesHi || verifyMsg) : (tx.whyNotTwoChoicesEn || verifyMsg), {
        color: '#92400E',
        font: `600 19px ${FONT_FAMILY}`,
      });
    }
  } else {
    b.section(isHi ? '4. पशुपालक के लिए सुरक्षा निर्देश' : '4. Safety Guidance for Dairy Farmer');
    (isHi ? tx.farmerGuidanceHi : tx.farmerGuidanceEn).forEach((g) => {
      b.paragraph(`• ${g}`, { indent: 12, gapAfter: 4 });
    });
  }

  // 5. Previous Treatment & Culture History
  b.section(isHi ? '5. पिछला उपचार एवं कल्चर इतिहास' : '5. Previous Treatment & Culture History');
  if (record.hadPreviousAntibiotics && record.previousAntibiotics?.length) {
    record.previousAntibiotics.forEach((p, idx) => {
      const name = p.customMedicineName || formatMedicineName(p.medicineId, lang);
      b.paragraph(
        `${idx + 1}. ${name} · ${t[`rt_${p.route}`] || p.route} · ${p.durationDays || '?'} ${isHi ? 'दिन' : 'days'} · ${t[`out_${p.outcome}`] || p.outcome}`,
        { indent: 10, gapAfter: 3 }
      );
    });
  } else {
    b.paragraph(isHi ? 'पिछला एंटीबायोटिक उपचार दर्ज नहीं।' : 'No prior antibiotic treatment recorded.', { color: '#64748B' });
  }

  const c = record.culture || {};
  if (c.status === 'pending') {
    b.kvRow(t.cultureTitle, isHi ? 'लंबित (PENDING)' : 'PENDING');
  } else if (c.performed) {
    b.kvRow(t.labNameLabel, `${c.labName || '—'} (${c.labDate || '—'})`);
    b.kvRow(t.organismIdentifiedLabel, c.noGrowth ? (isHi ? 'कोई जीवाणु वृद्धि नहीं' : 'NO bacterial growth') : (c.organismIdentified || t[`pg_${c.organismGroup}`] || '—'));
    if (!c.noGrowth) {
      b.kvRow(t.sensitiveLabel, (c.sensitiveAntibiotics || []).map((x) => formatMedicineName(x, lang)).join(', ') || '—');
      b.kvRow(t.resistantLabel, (c.resistantAntibiotics || []).map((x) => formatMedicineName(x, lang)).join(', ') || '—');
      b.kvRow(t.intermediateLabel, (c.intermediateAntibiotics || []).map((x) => formatMedicineName(x, lang)).join(', ') || '—');
    }
  } else {
    b.kvRow(t.cultureTitle, isHi ? 'परीक्षण नहीं कराया गया' : 'Not performed');
  }

  // Alternative treatments
  if (record.alternativeTreatments?.length) {
    b.section(isHi ? '6. वैकल्पिक उपचार इतिहास (संदर्भ मात्र)' : '6. Alternative Treatment History (Reference Only)');
    b.paragraph(t.altDisclaimer, { color: '#92400E', font: `600 17px ${FONT_FAMILY}` });
    record.alternativeTreatments.forEach((a, i) => {
      b.paragraph(
        `${i + 1}. [${t[`ac_${a.category}`] || a.category}] ${a.medicineName || '—'} · ${a.days || '?'}d · ${t[`altOutcome_${a.outcome}`] || a.outcome}`,
        { indent: 10, gapAfter: 3 }
      );
    });
  }

  // Milk Sample Photographs
  if (p1Img || p2Img) {
    b.section(isHi ? 'दूध नमूना तस्वीरें (केवल दृश्य साक्ष्य)' : 'Milk Sample Photographs (Visual Documentation Only)');
    b.paragraph(t.milkPhotosWarning, { color: '#475569', font: `500 17px ${FONT_FAMILY}` });
    b.drawPhotoPair(p1Img, p2Img, t.photo1Label, t.photo2Label);
  }

  // Regional Sources
  if (d.sourceIds?.length) {
    b.section(isHi ? 'संदर्भ स्रोत' : 'Reference Sources');
    d.sourceIds.forEach((sid) => {
      const s = RESEARCH_SOURCES[sid];
      if (s) b.paragraph(`• ${s.title} (${s.year})`, { font: `400 17px ${FONT_FAMILY}`, color: '#475569', gapAfter: 2 });
    });
  }

  // Mandatory Section 21 Disclaimer
  b.callout(
    t.disclaimerTitle,
    [t.masterDisclaimerText, ...t.disclaimerPoints],
    '#FEF3C7',
    '#D97706',
    '#92400E'
  );

  const pages = b.finish();
  return buildPdfFromJpegs(pages);
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportCasePdf(record, lang = 'en', mode = 'vet', action = 'download') {
  const blob = await generateCasePdfBlob(record, lang, mode);
  const safeCase = String(record.caseNumber || 'case').replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = lang === 'hi' ? 'HI' : 'EN';
  const filename = `AR-Mastitis-Pro-${safeCase}-${suffix}.pdf`;

  if (action === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `AR Mastitis Pro — ${record.caseNumber}`,
        text: 'Veterinary clinical decision-support PDF report.',
        files: [file],
      });
      return { method: 'share', filename, sizeBytes: blob.size };
    }
  }

  triggerBlobDownload(blob, filename);
  return { method: 'download', filename, sizeBytes: blob.size };
}
