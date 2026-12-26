import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { formatMedicineName } from '../data/medicines.js';
import { getTranslations } from '../i18n/index.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchLogoDataUrl() {
  try {
    const res = await fetch('./public/logo.png');
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

/**
 * Generates clean, structured bilingual (English / Hindi) printable report HTML
 * containing every required clinical field, milk photographs, regulatory cautions, and disclaimer.
 */
export async function buildReportHtml(record, lang = 'en', mode = 'vet') {
  const t = getTranslations(lang);
  const logoSrc = await fetchLogoDataUrl();
  const d = record.diagnosis;
  const plan = record.treatmentPlan;
  const disease = DISEASE_KNOWLEDGE_BASE[d.primaryCondition];
  const dateStr = new Date(record.createdAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const severityColors = {
    mild: '#0D9488',
    moderate: '#D97706',
    severe: '#EA580C',
    emergency: '#DC2626',
  };

  const udderLabels = (record.symptoms.udderSymptoms || []).map((id) => t[`ud_${id}`] || id).join(', ') || '—';
  const milkLabels = (record.symptoms.milkAppearance || []).map((id) => t[`mk_${id}`] || id).join(', ') || '—';
  const genLabels = (record.symptoms.generalCondition || []).map((id) => t[`gc_${id}`] || id).join(', ') || '—';
  const qLabels = (record.symptoms.affectedQuarters || []).map((id) => t[`q_${id}`] || id).join(', ') || '—';

  const priorAbxHtml = record.hadPreviousAntibiotics && (record.previousAntibiotics || []).length > 0
    ? `<table class="pdf-table">
        <thead><tr>
          <th>${esc(t.medicineName)}</th>
          <th>${esc(t.routeLabel)}</th>
          <th>${esc(t.durationDaysLabel)}</th>
          <th>${esc(t.outcomeLabel)}</th>
          <th>${esc(t.treatmentDateLabel)}</th>
        </tr></thead>
        <tbody>${record.previousAntibiotics
          .map(
            (p) => `<tr>
              <td>${esc(p.customMedicineName || formatMedicineName(p.medicineId, lang))}${p.activeIngredients ? `<br/><small>${esc(p.activeIngredients)}</small>` : ''}</td>
              <td>${esc(t[`rt_${p.route}`] || p.route)}</td>
              <td>${esc(p.durationDays ?? '—')}</td>
              <td>${esc(t[`out_${p.outcome}`] || p.outcome)}</td>
              <td>${esc(p.treatmentDate || '—')}</td>
            </tr>`
          )
          .join('')}</tbody>
      </table>`
    : `<p class="pdf-muted">${esc(t.no)}</p>`;

  const cultureHtml = record.culture?.performed
    ? `<div class="pdf-kv-grid">
        <div><strong>${esc(t.organismIdentifiedLabel)}:</strong> ${esc(record.culture.noGrowth ? t.noGrowthToggle : record.culture.organismIdentified || t[`pg_${record.culture.organismGroup}`] || '—')}</div>
        <div><strong>${esc(t.gramTypeLabel)}:</strong> ${esc(t[`gr_${record.culture.gramType}`] || '—')}</div>
        <div><strong>${esc(t.labDateLabel)}:</strong> ${esc(record.culture.labDate || '—')}</div>
        <div><strong>${esc(t.labNameLabel)}:</strong> ${esc(record.culture.labName || '—')}</div>
        <div class="pdf-span2"><strong>${esc(t.sensitiveLabel)}:</strong> ${esc((record.culture.sensitiveAntibiotics || []).map((id) => formatMedicineName(id, lang)).join(', ') || '—')}</div>
        <div class="pdf-span2"><strong>${esc(t.resistantLabel)}:</strong> ${esc((record.culture.resistantAntibiotics || []).map((id) => formatMedicineName(id, lang)).join(', ') || '—')}</div>
        <div class="pdf-span2"><strong>${esc(t.intermediateLabel)}:</strong> ${esc((record.culture.intermediateAntibiotics || []).map((id) => formatMedicineName(id, lang)).join(', ') || '—')}</div>
      </div>`
    : `<p class="pdf-muted">${esc(t.no)}</p>`;

  const altHtml = (record.alternativeTreatments || []).length > 0
    ? `<table class="pdf-table">
        <thead><tr>
          <th>${esc(t.altCategoryLabel)}</th>
          <th>${esc(t.altNameLabel)}</th>
          <th>${esc(t.altDoseLabel)}</th>
          <th>${esc(t.outcomeLabel)}</th>
        </tr></thead>
        <tbody>${record.alternativeTreatments
          .map(
            (a) => `<tr>
              <td>${esc(t[`ac_${a.category}`] || a.category)}</td>
              <td>${esc(a.medicineName)}${a.manufacturerOrSource ? `<br/><small>${esc(a.manufacturerOrSource)}</small>` : ''}</td>
              <td>${esc(a.doseIfKnown || '—')}</td>
              <td>${esc(t[`altOutcome_${a.outcome}`] || a.outcome)}</td>
            </tr>`
          )
          .join('')}</tbody>
      </table><p class="pdf-small">${esc(t.altDisclaimer)}</p>`
    : `<p class="pdf-muted">—</p>`;

  const diffHtml = d.differentials?.length
    ? d.differentials
        .map(
          (df) => `<li><strong>${esc(lang === 'hi' ? DISEASE_KNOWLEDGE_BASE[df.diseaseId]?.nameHi : DISEASE_KNOWLEDGE_BASE[df.diseaseId]?.nameEn)}</strong> — ${esc(lang === 'hi' ? df.reasonHi : df.reasonEn)}</li>`
        )
        .join('')
    : `<li>${esc(t.noDifferentials)}</li>`;

  const treatmentHtml =
    mode === 'farmer'
      ? `<div class="pdf-box pdf-box-warn">
          <strong>${esc(t.farmerSectionTitle)}</strong>
          <p>${esc(t.farmerNoPrescriptionWarning)}</p>
          <ul>${(lang === 'hi' ? plan.farmerGuidanceHi : plan.farmerGuidanceEn).map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
        </div>`
      : `<p class="pdf-small"><strong>${esc(t.decisionSupportNote)}</strong></p>
        <p><strong>${esc(lang === 'hi' ? plan.summaryHi : plan.summaryEn)}</strong></p>
        ${plan.regulatoryFilteredCount > 0 ? `<p class="pdf-small">${esc(t.regulatoryWithheldPrefix)} <strong>${plan.regulatoryFilteredCount}</strong> ${esc(t.regulatoryWithheldSuffix)}</p>` : ''}
        ${(plan.recommendations || [])
          .map(
            (rec) => `<div class="pdf-rx-card">
              <div class="pdf-rx-head">
                <span class="pdf-badge">${esc(rec.rank === 'top_choice' ? t.topChoice : t.secondChoice)}</span>
                <strong>${esc(lang === 'hi' ? rec.medicineNameHi || rec.medicineName : rec.medicineName)}</strong>
              </div>
              <div class="pdf-kv-grid">
                <div><strong>${esc(t.activeIngredientsShort)}:</strong> ${esc((rec.activeIngredients || []).join(' + '))}</div>
                <div><strong>${esc(t.routeLabel)}:</strong> ${esc(t[`rt_${rec.route}`] || rec.route)}</div>
                <div><strong>${esc(t.cultureMatch)}:</strong> ${esc(t[`cm_${rec.cultureSensitivityMatch}`] || rec.cultureSensitivityMatch)}</div>
                <div><strong>${esc(t.whyConsidered)}:</strong> ${esc(lang === 'hi' ? rec.rationaleHi : rec.rationaleEn)}</div>
                <div class="pdf-span2"><strong>${esc(t.doseDurationLabel)}:</strong> ${esc(lang === 'hi' ? rec.doseAndDurationHi : rec.doseAndDurationEn)}</div>
                <div><strong>${esc(t.milkWithdrawalLabel)}:</strong> ${esc(lang === 'hi' ? rec.milkWithdrawalHi : rec.milkWithdrawalEn)}</div>
                <div><strong>${esc(t.meatWithdrawalLabel)}:</strong> ${esc(lang === 'hi' ? rec.meatWithdrawalHi : rec.meatWithdrawalEn)}</div>
                <div class="pdf-span2"><strong>${esc(t.contraindicationsLabel)}:</strong> ${esc(lang === 'hi' ? rec.contraindicationsHi : rec.contraindicationsEn)}</div>
              </div>
            </div>`
          )
          .join('')}
        ${(plan.recommendations || []).length < 2 && (lang === 'hi' ? plan.whyNotTwoChoicesHi : plan.whyNotTwoChoicesEn) ? `<p class="pdf-small"><strong>${esc(t.whyNotTwoTitle)}:</strong> ${esc(lang === 'hi' ? plan.whyNotTwoChoicesHi : plan.whyNotTwoChoicesEn)}</p>` : ''}`;

  const photos = [
    { img: record.symptoms.milkPhoto1, title: t.photo1Label },
    { img: record.symptoms.milkPhoto2, title: t.photo2Label },
  ].filter((p) => p.img && p.img.dataUrl);

  const photosHtml = photos.length
    ? `<div class="pdf-section">
        <h3>${esc(t.milkPhotosTitle)}</h3>
        <p class="pdf-small">${esc(t.milkPhotosWarning)}</p>
        <div class="pdf-photos">${photos
          .map(
            (p) => `<figure><img src="${p.img.dataUrl}" alt="${esc(p.title)}" /><figcaption>${esc(p.title)}</figcaption></figure>`
          )
          .join('')}</div>
      </div>`
    : '';

  return `<div class="pdf-report" lang="${lang}">
    <div class="pdf-header">
      <div class="pdf-brand">
        ${logoSrc ? `<img src="${logoSrc}" alt="AR Mastitis Pro Logo" class="pdf-logo" />` : ''}
        <div>
          <div class="pdf-app-name">${esc(t.appName)}</div>
          <div class="pdf-tagline">${esc(t.tagline)}</div>
        </div>
      </div>
      <div class="pdf-meta">
        <div><strong>${esc(t.caseIdLabel)}:</strong> ${esc(record.caseNumber)}</div>
        <div><strong>${esc(dateStr)}</strong></div>
        <div><strong>${esc(t.modeVetShort)} / ${esc(t.modeFarmerShort)}:</strong> ${esc(mode === 'vet' ? t.modeVetShort : t.modeFarmerShort)}</div>
      </div>
    </div>

    ${d.isEmergency ? `<div class="pdf-emergency">${esc((lang === 'hi' ? plan.emergencyWarningsHi : plan.emergencyWarningsEn).join(' '))}</div>` : ''}

    <div class="pdf-section">
      <h3>${esc(t.step1Label)}</h3>
      <div class="pdf-kv-grid">
        <div><strong>${esc(t.animalId)}:</strong> ${esc(record.animal.animalId || '—')}</div>
        <div><strong>${esc(t.species)}:</strong> ${esc(t[record.animal.species] || record.animal.species)}</div>
        <div><strong>${esc(t.breed)}:</strong> ${esc(record.animal.breed || '—')}</div>
        <div><strong>${esc(t.lactationStatus)}:</strong> ${esc(t[`lact_${record.animal.lactationStatus}`] || '—')}</div>
        <div><strong>${esc(t.durationLabel)}:</strong> ${esc(t[`dur_${record.symptoms.duration}`] || '—')}</div>
        <div><strong>${esc(t.quartersTitle)}:</strong> ${esc(qLabels)}</div>
        <div class="pdf-span2"><strong>${esc(t.udderSymptomsTitle)}:</strong> ${esc(udderLabels)}</div>
        <div class="pdf-span2"><strong>${esc(t.milkAppearanceTitle)}:</strong> ${esc(milkLabels)}</div>
        <div class="pdf-span2"><strong>${esc(t.generalConditionTitle)}:</strong> ${esc(genLabels)}${record.symptoms.otherGeneralConditionText ? ` (${esc(record.symptoms.otherGeneralConditionText)})` : ''}</div>
      </div>
    </div>

    <div class="pdf-section">
      <h3>${esc(t.step3Label)}</h3>
      <div class="pdf-diag-banner" style="border-left: 5px solid ${severityColors[d.severity] || '#0B4F7A'}">
        <div class="pdf-diag-main">${esc(lang === 'hi' ? disease.nameHi : disease.nameEn)}</div>
        <div class="pdf-diag-chips">
          <span><strong>${esc(t.severityTitle)}:</strong> ${esc(t[`sev_${d.severity}`])}</span>
          <span><strong>${esc(t.suspectedPathogenTitle)}:</strong> ${esc(t[`pg_${d.suspectedPathogen}`])}</span>
          <span><strong>${esc(t.evidenceLevelTitle)}:</strong> ${esc(t[`ev_${d.evidenceLevel}`])}</span>
        </div>
      </div>
      <p><strong>${esc(t.differentialTitle)}:</strong></p>
      <ul>${diffHtml}</ul>
      <p><strong>${esc(t.investigationsTitle)}:</strong></p>
      <ul>${(d.recommendedInvestigations || []).map((k) => `<li>${esc(t[k] || k)}</li>`).join('')}</ul>
    </div>

    <div class="pdf-section">
      <h3>${esc(t.priorAbxQuestion)}</h3>
      ${priorAbxHtml}
    </div>

    <div class="pdf-section">
      <h3>${esc(t.cultureTitle)}</h3>
      ${cultureHtml}
    </div>

    <div class="pdf-section">
      <h3>${esc(t.altTitle)}</h3>
      ${altHtml}
    </div>

    <div class="pdf-section">
      <h3>${esc(mode === 'farmer' ? t.farmerSectionTitle : t.treatmentSectionTitle)}</h3>
      ${treatmentHtml}
    </div>

    ${photosHtml}

    <div class="pdf-disclaimer">
      <strong>${esc(t.disclaimerTitle)}:</strong> ${esc(t.pdfDisclaimer)}
      <br/><small>${esc(t.verifyVetMsg)}</small>
    </div>
  </div>`;
}

/**
 * Pure-JS minimal PDF 1.4 builder that embeds JPEG images into an A4 multi-page PDF Blob.
 * Zero external library dependencies!
 */
function buildPdfFromJpegPages(pages) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0]; // object 0 unused

  const pushStr = (s) => {
    const b = encoder.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const markObj = () => {
    offsets.push(offset);
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const pageCount = pages.length;
  // Object ID layout:
  // 1 = Catalog
  // 2 = Pages
  // For each page i (0..n-1):
  //   pageObj = 3 + i*3
  //   contentObj = 4 + i*3
  //   imgObj = 5 + i*3
  const pageIds = pages.map((_, i) => 3 + i * 3);

  markObj();
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  markObj();
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  const A4_W = 595.28;
  const A4_H = 841.89;

  for (let i = 0; i < pageCount; i++) {
    const p = pages[i];
    const pageObj = 3 + i * 3;
    const contentObj = 4 + i * 3;
    const imgObj = 5 + i * 3;
    const imgName = `/Im${i}`;

    const drawH = Math.min(A4_H, (p.height * A4_W) / p.width);
    const drawY = A4_H - drawH;
    const stream = `q\n${A4_W.toFixed(2)} 0 0 ${drawH.toFixed(2)} 0 ${drawY.toFixed(2)} cm\n${imgName} Do\nQ\n`;

    markObj();
    pushStr(
      `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << /XObject << ${imgName} ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>\nendobj\n`
    );

    markObj();
    pushStr(`${contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);

    markObj();
    pushStr(
      `${imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`
    );
    pushBytes(p.bytes);
    pushStr('\nendstream\nendobj\n');
  }

  const xrefOffset = offset;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Triggers native Print / Save as PDF (best Devanagari shaping across all devices & offline Chrome!).
 */
export async function printCaseReport(record, lang, mode) {
  const html = await buildReportHtml(record, lang, mode);
  let printRoot = document.getElementById('print-root');
  if (!printRoot) {
    printRoot = document.createElement('div');
    printRoot.id = 'print-root';
    document.body.appendChild(printRoot);
  }
  printRoot.innerHTML = html;
  // Ensure images finish decoding before print dialog opens
  const imgs = Array.from(printRoot.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((res) => {
            img.onload = res;
            img.onerror = res;
          })
    )
  );
  document.body.classList.add('printing-report');
  window.print();
  setTimeout(() => {
    document.body.classList.remove('printing-report');
  }, 800);
}

/**
 * Builds a real downloadable/shareable .pdf binary file offline using SVG foreignObject
 * rasterization (HarfBuzz text shaping for crisp English + Hindi Devanagari!)
 * Falls back gracefully to printCaseReport() if the WebView restricts foreignObject canvas export.
 */
export async function generateCasePdfBlob(record, lang, mode) {
  const html = await buildReportHtml(record, lang, mode);

  // Measure height off-screen
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#fff;z-index:-1;';
  host.innerHTML = `<style>
    .pdf-report{font-family:'Noto Sans Devanagari','Inter',system-ui,-apple-system,sans-serif;color:#12263a;padding:28px;font-size:12px;line-height:1.45;background:#fff;}
    .pdf-header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0B4F7A;padding-bottom:12px;margin-bottom:14px;}
    .pdf-brand{display:flex;align-items:center;gap:12px;}
    .pdf-logo{width:54px;height:54px;object-fit:contain;border-radius:10px;}
    .pdf-app-name{font-size:20px;font-weight:800;color:#0B4F7A;}
    .pdf-tagline{font-size:11px;color:#0D9488;font-weight:600;}
    .pdf-meta{text-align:right;font-size:11px;}
    .pdf-emergency{background:#FEF2F2;border:2px solid #DC2626;color:#991B1B;padding:10px;border-radius:8px;font-weight:700;margin-bottom:12px;}
    .pdf-section{margin-bottom:12px;page-break-inside:avoid;}
    .pdf-section h3{font-size:13px;color:#0B4F7A;border-bottom:1px solid #cbd5e1;padding-bottom:3px;margin:0 0 6px;}
    .pdf-kv-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;}
    .pdf-span2{grid-column:span 2;}
    .pdf-table{width:100%;border-collapse:collapse;font-size:11px;margin-top:4px;}
    .pdf-table th,.pdf-table td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;}
    .pdf-table th{background:#EFF6FB;color:#0B4F7A;}
    .pdf-diag-banner{background:#F0F9FF;padding:10px 12px;border-radius:6px;margin-bottom:6px;}
    .pdf-diag-main{font-size:16px;font-weight:800;color:#0B4F7A;}
    .pdf-diag-chips{display:flex;flex-wrap:wrap;gap:12px;font-size:11px;margin-top:4px;}
    .pdf-rx-card{border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;margin-top:8px;background:#FAFCFE;}
    .pdf-rx-head{display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:13px;}
    .pdf-badge{background:#0D9488;color:#fff;font-size:9px;padding:2px 6px;border-radius:4px;font-weight:700;}
    .pdf-box-warn{background:#FFFBEB;border:1px solid #D97706;padding:10px;border-radius:6px;}
    .pdf-photos{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px;}
    .pdf-photos figure{margin:0;text-align:center;}
    .pdf-photos img{max-width:100%;max-height:220px;border:1px solid #cbd5e1;border-radius:6px;}
    .pdf-photos figcaption{font-size:10px;color:#475569;margin-top:3px;}
    .pdf-disclaimer{border-top:2px solid #0B4F7A;margin-top:14px;padding-top:8px;font-size:10px;color:#334155;}
    .pdf-muted{color:#64748b;font-style:italic;margin:2px 0;}
    .pdf-small{font-size:10px;color:#475569;margin:2px 0;}
    ul{margin:4px 0;padding-left:18px;}
  </style>${html}`;

  document.body.appendChild(host);
  const measuredHeight = Math.max(host.scrollHeight, 1000);
  const inlineCss = host.querySelector('style').innerHTML;
  document.body.removeChild(host);

  const width = 794;
  const pageHeight = 1123; // A4 @ 96dpi
  const scale = 1.5;

  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${measuredHeight}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml">
        <style>${inlineCss}</style>
        ${html}
      </div>
    </foreignObject>
  </svg>`;

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('SVG rasterize failed'));
    el.src = svgDataUrl;
  });

  const pages = [];
  const totalPages = Math.ceil(measuredHeight / pageHeight);
  for (let i = 0; i < totalPages; i++) {
    const sy = i * pageHeight;
    const sh = Math.min(pageHeight, measuredHeight - sy);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(sh * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, sy, width, sh, 0, 0, canvas.width, canvas.height);
    const jpgUrl = canvas.toDataURL('image/jpeg', 0.88);
    pages.push({
      width: canvas.width,
      height: canvas.height,
      bytes: dataUrlToUint8Array(jpgUrl),
    });
  }

  return buildPdfFromJpegPages(pages);
}

export async function exportCasePdf(record, lang, mode, action = 'download') {
  const filename = `AR-Mastitis-Pro_${record.caseNumber}_${record.animal.animalId || 'case'}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (action === 'print') {
    await printCaseReport(record, lang, mode);
    return { method: 'print' };
  }

  try {
    const blob = await generateCasePdfBlob(record, lang, mode);
    const file = new File([blob], filename, { type: 'application/pdf' });

    if (action === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `AR Mastitis Pro — ${record.caseNumber}`,
        text: `Veterinary mastitis case report for ${record.animal.animalId}`,
        files: [file],
      });
      return { method: 'share' };
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { method: 'download', filename };
  } catch {
    // Graceful fallback to native print-to-PDF (guarantees zero broken exports!)
    await printCaseReport(record, lang, mode);
    return { method: 'print_fallback' };
  }
}
