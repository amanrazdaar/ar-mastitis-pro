import { getTranslations } from '../i18n/index.js';
import { comparePreliminaryAndCulture, runDiagnosticEngine } from '../engine/diagnosticEngine.js';
import { runTreatmentEngine } from '../engine/treatmentEngine.js';
import { saveCaseRecord } from '../db/storage.js';
import { compressImageFile, formatBytes } from '../utils/imageProcessor.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, showToast, state } from './store.js';
import { renderMedicineChecklist } from './medicineChecklist.js';
import { PATHOGEN_GROUP_OPTIONS } from './step2.js';

function readPdfFile(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 3 * 1024 * 1024) {
      reject(new Error('PDF exceeds 3 MB limit.'));
      return;
    }
    const r = new FileReader();
    r.onload = () => resolve({ name: file.name || 'lab-report.pdf', sizeBytes: file.size, dataUrl: r.result });
    r.onerror = () => reject(new Error('Failed to read PDF.'));
    r.readAsDataURL(file);
  });
}

/**
 * Attach or update a laboratory culture report on an EXISTING saved case.
 * NEVER overwrites the original preliminary assessment:
 *  - Preserves record.originalPreliminaryAssessment
 *  - Stores record.revisedAssessment + record.cultureComparison
 */
export function renderCultureUpdate(container, actions) {
  const lang = state.settings.language;
  const t = getTranslations(lang);
  const record =
    state.cases.find((c) => c.id === state.cultureUpdateCaseId) || state.activeCaseRecord;

  if (!record) {
    container.innerHTML = `<div class="card"><p>${escapeHtml(t.noResults)}</p><button type="button" class="btn btn-outline" id="cu-back">${escapeHtml(t.back)}</button></div>`;
    container.querySelector('#cu-back')?.addEventListener('click', () => actions.navigate('history'));
    return;
  }

  // Clone culture fields for editing
  const culture = {
    status: 'yes',
    performed: true,
    noGrowth: Boolean(record.culture?.noGrowth),
    organismIdentified: record.culture?.organismIdentified || '',
    organismGroup: record.culture?.organismGroup || 'unknown',
    gramType: record.culture?.gramType || 'other',
    sensitiveAntibiotics: [...(record.culture?.sensitiveAntibiotics || [])],
    resistantAntibiotics: [...(record.culture?.resistantAntibiotics || [])],
    intermediateAntibiotics: [...(record.culture?.intermediateAntibiotics || [])],
    labDate: record.culture?.labDate || '',
    labName: record.culture?.labName || '',
    labReportImage: record.culture?.labReportImage || null,
    labReportPdf: record.culture?.labReportPdf || null,
  };

  let labSearch = { sensitiveAntibiotics: '', resistantAntibiotics: '', intermediateAntibiotics: '' };
  let labExpanded = {
    sensitiveAntibiotics: new Set(['injectable_antibiotics', 'intramammary_infusions']),
    resistantAntibiotics: new Set(['injectable_antibiotics', 'intramammary_infusions']),
    intermediateAntibiotics: new Set(['injectable_antibiotics']),
  };

  const buildLabHost = (hostEl, listKey, variant) => {
    if (!hostEl) return;
    const selectedIds = culture[listKey] || [];
    const customEntries = selectedIds
      .filter((x) => String(x).startsWith('custom:'))
      .map((token) => ({ token, label: token.slice(7), activeIngredients: '' }));

    renderMedicineChecklist(hostEl, {
      idPrefix: `cu-${listKey}`,
      lang,
      t,
      regulatoryRules: state.regulatoryRules,
      selectedIds,
      customEntries,
      variant,
      allowAntibioticsOnly: true,
      allowCategories: ['injectable_antibiotics', 'intramammary_infusions', 'other_custom'],
      searchQuery: labSearch[listKey],
      expandedCategories: labExpanded[listKey],
      onSearchChange: (val, pos) => {
        labSearch[listKey] = val;
        buildLabHost(hostEl, listKey, variant);
        const inp = hostEl.querySelector(`#cu-${listKey}-search`);
        if (inp) { inp.focus(); if (typeof pos === 'number') inp.setSelectionRange(pos, pos); }
      },
      onToggleCategory: (catId) => {
        if (labExpanded[listKey].has(catId)) labExpanded[listKey].delete(catId);
        else labExpanded[listKey].add(catId);
        buildLabHost(hostEl, listKey, variant);
      },
      onToggleItem: (medId) => {
        const was = culture[listKey].includes(medId);
        for (const k of ['sensitiveAntibiotics', 'resistantAntibiotics', 'intermediateAntibiotics']) {
          culture[k] = culture[k].filter((x) => x !== medId);
        }
        if (!was) culture[listKey].push(medId);
        paint();
      },
      onAddCustom: (name, actives) => {
        const token = `custom:${actives ? `${name} (${actives})` : name}`;
        for (const k of ['sensitiveAntibiotics', 'resistantAntibiotics', 'intermediateAntibiotics']) {
          culture[k] = culture[k].filter((x) => x.toLowerCase() !== token.toLowerCase());
        }
        culture[listKey].push(token);
        labExpanded[listKey].add('other_custom');
        paint();
      },
      onClearAll: () => {
        culture[listKey] = [];
        paint();
      },
    });
  };

  const paint = () => {
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2>${escapeHtml(t.cultureUpdateTitle)}</h2>
            <p class="small">${escapeHtml(record.caseNumber)} · ${escapeHtml(record.animal?.animalId || '')} (${escapeHtml(record.animal?.species === 'buffalo' ? t.buffalo : t.cow)})</p>
          </div>
          <span class="badge badge-teal">${escapeHtml(t.preservesOriginalBadge)}</span>
        </div>

        <div class="alert alert-info" style="font-size:0.8rem;padding:8px 10px;">
          ${ICONS.info(16)}
          <span>${escapeHtml(t.cultureUpdateIntro)}</span>
        </div>

        <button type="button" class="choice-tile ${culture.noGrowth ? 'selected' : ''}" id="cu-nogrowth" style="margin-bottom:12px;">
          <span class="check-box">${culture.noGrowth ? ICONS.check(14) : ''}</span>
          <span>${escapeHtml(t.noGrowthToggle)}</span>
        </button>

        ${
          !culture.noGrowth
            ? `<div class="field">
                 <label for="cu-org">${escapeHtml(t.organismIdentifiedLabel)}</label>
                 <input id="cu-org" class="input" type="text" placeholder="${escapeHtml(t.organismPlaceholder)}" value="${escapeHtml(culture.organismIdentified)}" />
               </div>
               <div class="grid-2">
                 <div class="field">
                   <label for="cu-group">${escapeHtml(t.organismGroupLabel)}</label>
                   <select id="cu-group" class="select">
                     ${PATHOGEN_GROUP_OPTIONS.map((g) => `<option value="${g}" ${culture.organismGroup === g ? 'selected' : ''}>${escapeHtml(t[`pg_${g}`] || g)}</option>`).join('')}
                   </select>
                 </div>
                 <div class="field">
                   <label for="cu-gram">${escapeHtml(t.gramTypeLabel)}</label>
                   <select id="cu-gram" class="select">
                     ${['gram_positive', 'gram_negative', 'mixed', 'fungal', 'other']
                       .map((g) => `<option value="${g}" ${culture.gramType === g ? 'selected' : ''}>${escapeHtml(t[`gr_${g}`])}</option>`)
                       .join('')}
                   </select>
                 </div>
               </div>

               <div class="field"><label style="color:var(--sev-mild-fg);">${escapeHtml(t.sensitiveLabel)}</label><div id="cu-s-host"></div></div>
               <div class="field"><label style="color:var(--sev-em-fg);">${escapeHtml(t.resistantLabel)}</label><div id="cu-r-host"></div></div>
               <div class="field"><label style="color:var(--sev-mod-fg);">${escapeHtml(t.intermediateLabel)}</label><div id="cu-i-host"></div></div>`
            : ''
        }

        <div class="grid-2" style="margin-top:8px;">
          <div class="field">
            <label for="cu-date">${escapeHtml(t.labDateLabel)}</label>
            <input id="cu-date" class="input" type="date" value="${escapeHtml(culture.labDate)}" />
          </div>
          <div class="field">
            <label for="cu-lab">${escapeHtml(t.labNameLabel)}</label>
            <input id="cu-lab" class="input" type="text" value="${escapeHtml(culture.labName)}" />
          </div>
        </div>

        <div class="photo-slot" style="margin-top:8px;">
          <div class="photo-slot-title">${escapeHtml(t.labPhotoLabel)}</div>
          <input id="cu-cam-inp" type="file" accept="image/*" capture="environment" style="display:none;" />
          <input id="cu-gal-inp" type="file" accept="image/*,application/pdf" style="display:none;" />
          ${
            culture.labReportImage?.dataUrl
              ? `<img src="${culture.labReportImage.dataUrl}" class="photo-preview" alt="Lab report" />
                 <button type="button" class="btn btn-danger btn-sm" id="cu-del-img">${ICONS.trash(14)} ${escapeHtml(t.remove)}</button>`
              : culture.labReportPdf?.dataUrl
              ? `<div class="alert alert-info" style="font-size:0.82rem;padding:8px;">${ICONS.fileText(15)} <span>${escapeHtml(culture.labReportPdf.name)} (${escapeHtml(formatBytes(culture.labReportPdf.sizeBytes))})</span></div>
                 <button type="button" class="btn btn-danger btn-sm" id="cu-del-pdf">${ICONS.trash(14)} ${escapeHtml(t.remove)}</button>`
              : `<div class="btn-row">
                   <button type="button" class="btn btn-outline btn-sm" id="cu-btn-cam">${ICONS.camera(15)} ${escapeHtml(t.takePhoto)}</button>
                   <button type="button" class="btn btn-outline btn-sm" id="cu-btn-gal">${ICONS.image(15)} ${escapeHtml(t.chooseGalleryOrPdf)}</button>
                 </div>`
          }
        </div>
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline" id="cu-cancel">${ICONS.arrowLeft(18)} ${escapeHtml(t.cancel)}</button>
        <button type="button" class="btn btn-teal" id="cu-save">${ICONS.check(18)} ${escapeHtml(t.saveCultureUpdateBtn)}</button>
      </div>
    `;

    if (!culture.noGrowth) {
      buildLabHost(container.querySelector('#cu-s-host'), 'sensitiveAntibiotics', 'lab-s');
      buildLabHost(container.querySelector('#cu-r-host'), 'resistantAntibiotics', 'lab-r');
      buildLabHost(container.querySelector('#cu-i-host'), 'intermediateAntibiotics', 'lab-i');
    }

    container.querySelector('#cu-nogrowth')?.addEventListener('click', () => {
      culture.noGrowth = !culture.noGrowth;
      paint();
    });
    container.querySelector('#cu-org')?.addEventListener('input', (e) => { culture.organismIdentified = e.target.value; });
    container.querySelector('#cu-group')?.addEventListener('change', (e) => { culture.organismGroup = e.target.value; });
    container.querySelector('#cu-gram')?.addEventListener('change', (e) => { culture.gramType = e.target.value; });
    container.querySelector('#cu-date')?.addEventListener('change', (e) => { culture.labDate = e.target.value; });
    container.querySelector('#cu-lab')?.addEventListener('input', (e) => { culture.labName = e.target.value; });

    container.querySelector('#cu-btn-cam')?.addEventListener('click', () => {
      const inp = container.querySelector('#cu-cam-inp');
      if (inp) { inp.value = ''; inp.click(); }
    });
    container.querySelector('#cu-btn-gal')?.addEventListener('click', () => {
      const inp = container.querySelector('#cu-gal-inp');
      if (inp) { inp.value = ''; inp.click(); }
    });
    const onFile = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
          culture.labReportPdf = await readPdfFile(file);
          culture.labReportImage = null;
        } else {
          culture.labReportImage = await compressImageFile(file, 'lab_report');
          culture.labReportPdf = null;
        }
        paint();
      } catch (err) {
        showToast(err?.message || 'Unable to read report file.');
      }
    };
    container.querySelector('#cu-cam-inp')?.addEventListener('change', onFile);
    container.querySelector('#cu-gal-inp')?.addEventListener('change', onFile);
    container.querySelector('#cu-del-img')?.addEventListener('click', () => { culture.labReportImage = null; paint(); });
    container.querySelector('#cu-del-pdf')?.addEventListener('click', () => { culture.labReportPdf = null; paint(); });

    container.querySelector('#cu-cancel')?.addEventListener('click', () => actions.navigate('step3'));
    container.querySelector('#cu-save')?.addEventListener('click', async () => {
      // Preserve ORIGINAL preliminary assessment untouched!
      const originalPreliminary = record.originalPreliminaryAssessment || {
        capturedAt: record.createdAt,
        diagnosis: record.diagnosis,
        treatmentPlan: record.treatmentPlan,
      };

      const engineInput = {
        animal: record.animal,
        symptoms: record.symptoms,
        hadPreviousAntibiotics: record.hadPreviousAntibiotics,
        previousAntibiotics: record.previousAntibiotics || [],
        culture: { ...culture, status: 'yes', performed: true },
        regulatoryRules: state.regulatoryRules,
        evidenceDb: state.evidenceDb,
        clinicalRuleConfig: state.clinicalRuleConfig,
      };

      const revisedDiagnosis = runDiagnosticEngine(engineInput);
      const revisedTreatment = runTreatmentEngine({ ...engineInput, diagnosis: revisedDiagnosis });
      const comparison = comparePreliminaryAndCulture(
        originalPreliminary.diagnosis,
        originalPreliminary.treatmentPlan,
        revisedDiagnosis,
        revisedTreatment,
        culture
      );

      const updatedRecord = {
        ...record,
        culture: { ...culture, status: 'yes', performed: true },
        originalPreliminaryAssessment: originalPreliminary,
        revisedAssessment: {
          updatedAt: new Date().toISOString(),
          diagnosis: revisedDiagnosis,
          treatmentPlan: revisedTreatment,
        },
        cultureComparison: comparison,
        diagnosis: revisedDiagnosis,
        treatmentPlan: revisedTreatment,
      };

      const saved = await saveCaseRecord(updatedRecord);
      state.activeCaseRecord = saved;
      await actions.refreshData();
      showToast(t.cultureUpdatedSavedToast);
      actions.navigate('step3');
    });
  };

  paint();
}
