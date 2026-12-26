import { formatMedicineName, getMedicineById } from '../data/medicines.js';
import { isMedicineEligibleForRecommendation } from '../data/regulations.js';
import { getTranslations } from '../i18n/index.js';
import { compressImageFile, formatBytes } from '../utils/imageProcessor.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, renderSaveBarHtml, showToast, state } from './store.js';
import { renderStepperHtml } from './step1.js';
import { renderMedicineChecklist } from './medicineChecklist.js';

export const PATHOGEN_GROUP_OPTIONS = [
  'unknown',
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
];

function getPriorEntryToken(entry) {
  if (entry.medicineId === 'custom' && entry.customMedicineName) {
    return `custom:${entry.customMedicineName}`;
  }
  return entry.medicineId;
}

function readPdfAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const MAX_BYTES = 3 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      reject(new Error('PDF exceeds 3 MB local storage limit.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name || 'lab-report.pdf',
      sizeBytes: file.size,
      dataUrl: reader.result,
      uploadedAt: new Date().toISOString(),
    });
    reader.onerror = () => reject(new Error('Unable to read PDF file.'));
    reader.readAsDataURL(file);
  });
}

export function renderStep2(container, actions) {
  const lang = state.settings.language;
  const t = getTranslations(lang);
  const d = state.draft;
  if (!d.culture.status) {
    d.culture.status = d.culture.performed ? 'yes' : 'no';
  }

  let priorSearch = '';
  let priorExpanded = new Set(['injectable_antibiotics', 'intramammary_infusions']);
  let labSearch = {
    sensitiveAntibiotics: '',
    resistantAntibiotics: '',
    intermediateAntibiotics: '',
  };
  let labExpanded = {
    sensitiveAntibiotics: new Set(['injectable_antibiotics', 'intramammary_infusions']),
    resistantAntibiotics: new Set(['injectable_antibiotics', 'intramammary_infusions']),
    intermediateAntibiotics: new Set(['injectable_antibiotics']),
  };

  const toggleInSet = (set, val) => {
    if (set.has(val)) set.delete(val);
    else set.add(val);
  };

  const buildPriorChecklistHost = (hostEl) => {
    if (!hostEl) return;
    const selectedTokens = d.previousAntibiotics.map(getPriorEntryToken);
    const customEntries = d.previousAntibiotics
      .filter((p) => p.medicineId === 'custom' && p.customMedicineName)
      .map((p) => ({
        token: `custom:${p.customMedicineName}`,
        label: p.customMedicineName,
        activeIngredients: p.activeIngredients || '',
      }));

    renderMedicineChecklist(hostEl, {
      idPrefix: 'prior-mc',
      lang,
      t,
      regulatoryRules: state.regulatoryRules,
      selectedIds: selectedTokens,
      customEntries,
      variant: 'default',
      allowAntibioticsOnly: false,
      searchQuery: priorSearch,
      expandedCategories: priorExpanded,
      onSearchChange: (val, pos) => {
        priorSearch = val;
        buildPriorChecklistHost(hostEl);
        const inp = hostEl.querySelector('#prior-mc-search');
        if (inp) {
          inp.focus();
          if (typeof pos === 'number') inp.setSelectionRange(pos, pos);
        }
      },
      onToggleCategory: (catId) => {
        toggleInSet(priorExpanded, catId);
        buildPriorChecklistHost(hostEl);
      },
      onToggleItem: (token) => {
        const idx = d.previousAntibiotics.findIndex((p) => getPriorEntryToken(p) === token);
        if (idx >= 0) {
          d.previousAntibiotics.splice(idx, 1);
        } else if (token.startsWith('custom:')) {
          d.previousAntibiotics.push({
            id: `abx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            medicineId: 'custom',
            customMedicineName: token.slice(7),
            activeIngredients: '',
            route: 'intramammary',
            durationDays: '',
            treatmentDate: '',
            outcome: 'no_improvement',
          });
        } else {
          const med = getMedicineById(token);
          d.previousAntibiotics.push({
            id: `abx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            medicineId: token,
            customMedicineName: '',
            activeIngredients: med ? (med.activeIngredients || []).join(', ') : '',
            route: med?.routes?.[0] || 'intramammary',
            durationDays: '',
            treatmentDate: '',
            outcome: 'no_improvement',
          });
        }
        paint();
      },
      onAddCustom: (name, actives) => {
        const token = `custom:${name}`;
        const existing = d.previousAntibiotics.find((p) => getPriorEntryToken(p).toLowerCase() === token.toLowerCase());
        if (!existing) {
          d.previousAntibiotics.push({
            id: `abx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            medicineId: 'custom',
            customMedicineName: name,
            activeIngredients: actives,
            route: 'other',
            durationDays: '',
            treatmentDate: '',
            outcome: 'no_improvement',
          });
          priorExpanded.add('other_custom');
        }
        paint();
      },
      onClearAll: () => {
        d.previousAntibiotics = [];
        paint();
      },
    });
  };

  const buildLabChecklistHost = (hostEl, listKey, variant) => {
    if (!hostEl) return;
    const culture = d.culture;
    const selectedIds = culture[listKey] || [];
    const customEntries = selectedIds
      .filter((x) => String(x).startsWith('custom:'))
      .map((token) => ({
        token,
        label: token.slice(7),
        activeIngredients: '',
      }));

    renderMedicineChecklist(hostEl, {
      idPrefix: `lab-${listKey}`,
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
        buildLabChecklistHost(hostEl, listKey, variant);
        const inp = hostEl.querySelector(`#lab-${listKey}-search`);
        if (inp) {
          inp.focus();
          if (typeof pos === 'number') inp.setSelectionRange(pos, pos);
        }
      },
      onToggleCategory: (catId) => {
        toggleInSet(labExpanded[listKey], catId);
        buildLabChecklistHost(hostEl, listKey, variant);
      },
      onToggleItem: (medId) => {
        const allKeys = ['sensitiveAntibiotics', 'resistantAntibiotics', 'intermediateAntibiotics'];
        const wasSelected = culture[listKey].includes(medId);
        for (const k of allKeys) {
          culture[k] = culture[k].filter((x) => x !== medId);
        }
        if (!wasSelected) {
          culture[listKey].push(medId);
        }
        paint();
      },
      onAddCustom: (name, actives) => {
        const label = actives ? `${name} (${actives})` : name;
        const token = `custom:${label}`;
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
    const culture = d.culture;

    container.innerHTML = `
      ${renderStepperHtml(2, t)}
      ${renderSaveBarHtml(t, ICONS.save(15))}

      <div class="card">
        <h2>${escapeHtml(t.step2Title)}</h2>
        <p class="small" style="margin-top:3px;">${escapeHtml(t.step2Subtitle)}</p>

        <div class="field" style="margin-top:12px;">
          <label>${escapeHtml(t.priorAbxQuestion)}</label>
          <div class="yn-row">
            <button type="button" class="yn-btn ${d.hadPreviousAntibiotics ? 'active' : ''}" data-prior-yn="yes">${escapeHtml(t.yes)}</button>
            <button type="button" class="yn-btn ${!d.hadPreviousAntibiotics ? 'active' : ''}" data-prior-yn="no">${escapeHtml(t.no)}</button>
          </div>
        </div>

        ${
          d.hadPreviousAntibiotics
            ? `<div style="margin-top:12px;">
                 <div style="font-weight:800;font-size:0.95rem;color:var(--blue-900);margin-bottom:6px;">
                   ${escapeHtml(t.whichMedicinesUsed)}
                 </div>
                 <div id="prior-checklist-host"></div>

                 ${
                   d.previousAntibiotics.length > 0
                     ? `<div style="margin-top:10px;">
                          <div class="small" style="font-weight:700;color:var(--blue-800);margin-bottom:6px;">
                            ${escapeHtml(t.selectedPriorDetailsTitle)} (${d.previousAntibiotics.length})
                          </div>
                          ${d.previousAntibiotics
                            .map((entry, idx) => {
                              const med = getMedicineById(entry.medicineId);
                              const displayName =
                                entry.medicineId === 'custom'
                                  ? entry.customMedicineName || t.customMedicineOption
                                  : formatMedicineName(entry.medicineId, lang);
                              const historicalIneligible =
                                med && !isMedicineEligibleForRecommendation(med, state.regulatoryRules);
                              return `
                                <div class="sub-card">
                                  <div class="sub-card-head">
                                    <span>#${idx + 1} ${escapeHtml(displayName)}</span>
                                    <button type="button" class="btn btn-danger btn-sm" style="min-height:32px;padding:4px 8px;" data-del-prior="${entry.id}" title="${escapeHtml(t.remove)}">${ICONS.trash(14)}</button>
                                  </div>
                                  ${
                                    historicalIneligible
                                      ? `<div class="alert alert-warn" style="padding:6px 8px;font-size:0.76rem;margin-bottom:8px;">
                                           ${ICONS.info(14)}
                                           <span>${escapeHtml(t.historicalIneligibleNote)}</span>
                                         </div>`
                                      : ''
                                  }
                                  ${
                                    entry.medicineId === 'custom'
                                      ? `<div class="field">
                                           <label class="small">${escapeHtml(t.customMedicinePlaceholder)}</label>
                                           <input class="input" type="text" data-prior-field="customMedicineName" data-idx="${idx}" value="${escapeHtml(entry.customMedicineName)}" />
                                         </div>`
                                      : ''
                                  }
                                  <div class="field">
                                    <label class="small">${escapeHtml(t.activeIngredientsLabel)}</label>
                                    <input class="input" type="text" data-prior-field="activeIngredients" data-idx="${idx}" placeholder="${escapeHtml(t.activeIngredientsPlaceholder)}" value="${escapeHtml(entry.activeIngredients || '')}" />
                                  </div>
                                  <div class="grid-2">
                                    <div class="field">
                                      <label>${escapeHtml(t.durationDaysLabel)}</label>
                                      <input class="input" type="number" min="1" max="30" inputmode="numeric" data-prior-field="durationDays" data-idx="${idx}" value="${escapeHtml(entry.durationDays ?? '')}" />
                                    </div>
                                    <div class="field">
                                      <label>${escapeHtml(t.routeLabel)}</label>
                                      <select class="select" data-prior-field="route" data-idx="${idx}">
                                        ${['intramammary', 'injectable', 'oral', 'topical', 'other']
                                          .map((r) => `<option value="${r}" ${entry.route === r ? 'selected' : ''}>${escapeHtml(t[`rt_${r}`])}</option>`)
                                          .join('')}
                                      </select>
                                    </div>
                                  </div>
                                  <div class="grid-2">
                                    <div class="field" style="margin-bottom:0;">
                                      <label>${escapeHtml(t.outcomeLabel)}</label>
                                      <select class="select" data-prior-field="outcome" data-idx="${idx}">
                                        ${['fully_improved', 'partially_improved', 'no_improvement', 'worsened', 'relapsed']
                                          .map((o) => `<option value="${o}" ${entry.outcome === o ? 'selected' : ''}>${escapeHtml(t[`out_${o}`])}</option>`)
                                          .join('')}
                                      </select>
                                    </div>
                                    <div class="field" style="margin-bottom:0;">
                                      <label>${escapeHtml(t.treatmentDateLabel)}</label>
                                      <input class="input" type="date" data-prior-field="treatmentDate" data-idx="${idx}" value="${escapeHtml(entry.treatmentDate || '')}" />
                                    </div>
                                  </div>
                                </div>`;
                            })
                            .join('')}
                        </div>`
                     : `<p class="small" style="margin:4px 0 0;">${escapeHtml(t.noPriorSelectedHint)}</p>`
                 }
               </div>`
            : ''
        }
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:8px;">${ICONS.flask(18)} ${escapeHtml(t.cultureTitle)}</div>
        <div class="alert alert-info" style="font-size:0.8rem;padding:8px 10px;">
          ${ICONS.info(16)}
          <span>${escapeHtml(t.culturePriorityBanner)}</span>
        </div>

        <div class="field">
          <label>${escapeHtml(t.cultureQuestion)}</label>
          <div class="yn-row" style="grid-template-columns:repeat(3,1fr);">
            <button type="button" class="yn-btn ${culture.status === 'no' ? 'active' : ''}" data-cult-status="no">${escapeHtml(t.no)}</button>
            <button type="button" class="yn-btn ${culture.status === 'pending' ? 'active' : ''}" data-cult-status="pending">${escapeHtml(t.culturePendingOption)}</button>
            <button type="button" class="yn-btn ${culture.status === 'yes' ? 'active' : ''}" data-cult-status="yes">${escapeHtml(t.yes)}</button>
          </div>
        </div>

        ${
          culture.status === 'pending'
            ? `<div class="alert alert-warn" style="font-size:0.82rem;padding:9px 11px;">
                 ${ICONS.info(16)}
                 <span>${escapeHtml(t.culturePendingHint)}</span>
               </div>
               <div class="grid-2">
                 <div class="field">
                   <label for="c-date">${escapeHtml(t.labDateLabel)}</label>
                   <input id="c-date" class="input" type="date" value="${escapeHtml(culture.labDate)}" />
                 </div>
                 <div class="field">
                   <label for="c-lab">${escapeHtml(t.labNameLabel)}</label>
                   <input id="c-lab" class="input" type="text" placeholder="${escapeHtml(t.labNamePlaceholder)}" value="${escapeHtml(culture.labName)}" />
                 </div>
               </div>`
            : ''
        }

        ${
          culture.status === 'yes'
            ? `<button type="button" class="choice-tile ${culture.noGrowth ? 'selected' : ''}" id="cult-nogrowth-btn" style="margin-bottom:12px;">
                 <span class="check-box">${culture.noGrowth ? ICONS.check(14) : ''}</span>
                 <span>${escapeHtml(t.noGrowthToggle)}</span>
               </button>

               ${
                 !culture.noGrowth
                   ? `<div class="field">
                        <label for="c-org">${escapeHtml(t.organismIdentifiedLabel)}</label>
                        <input id="c-org" class="input" type="text" placeholder="${escapeHtml(t.organismPlaceholder)}" value="${escapeHtml(culture.organismIdentified)}" />
                      </div>
                      <div class="grid-2">
                        <div class="field">
                          <label for="c-group">${escapeHtml(t.organismGroupLabel)}</label>
                          <select id="c-group" class="select">
                            ${PATHOGEN_GROUP_OPTIONS.map((g) => `<option value="${g}" ${culture.organismGroup === g ? 'selected' : ''}>${escapeHtml(t[`pg_${g}`] || g)}</option>`).join('')}
                          </select>
                        </div>
                        <div class="field">
                          <label for="c-gram">${escapeHtml(t.gramTypeLabel)}</label>
                          <select id="c-gram" class="select">
                            ${['gram_positive', 'gram_negative', 'mixed', 'fungal', 'other']
                              .map((g) => `<option value="${g}" ${culture.gramType === g ? 'selected' : ''}>${escapeHtml(t[`gr_${g}`])}</option>`)
                              .join('')}
                          </select>
                        </div>
                      </div>

                      <div class="field">
                        <label style="color:var(--sev-mild-fg);">${escapeHtml(t.sensitiveLabel)}</label>
                        <div id="lab-sensitive-host"></div>
                      </div>

                      <div class="field">
                        <label style="color:var(--sev-em-fg);">${escapeHtml(t.resistantLabel)}</label>
                        <div id="lab-resistant-host"></div>
                      </div>

                      <div class="field">
                        <label style="color:var(--sev-mod-fg);">${escapeHtml(t.intermediateLabel)}</label>
                        <div id="lab-intermediate-host"></div>
                      </div>`
                   : ''
               }

               <div class="grid-2" style="margin-top:10px;">
                 <div class="field">
                   <label for="c-date">${escapeHtml(t.labDateLabel)}</label>
                   <input id="c-date" class="input" type="date" value="${escapeHtml(culture.labDate)}" />
                 </div>
                 <div class="field">
                   <label for="c-lab">${escapeHtml(t.labNameLabel)}</label>
                   <input id="c-lab" class="input" type="text" placeholder="${escapeHtml(t.labNamePlaceholder)}" value="${escapeHtml(culture.labName)}" />
                 </div>
               </div>

               <div class="photo-slot" style="margin-top:6px;">
                 <div class="photo-slot-title">${escapeHtml(t.labPhotoLabel)}</div>
                 <input id="lab-photo-cam" type="file" accept="image/*" capture="environment" style="display:none;" />
                 <input id="lab-photo-gal" type="file" accept="image/*,application/pdf" style="display:none;" />
                 ${
                   culture.labReportImage?.dataUrl
                     ? `<img src="${culture.labReportImage.dataUrl}" alt="${escapeHtml(t.labPhotoLabel)}" class="photo-preview" />
                        <div class="small" style="margin-bottom:6px;">${escapeHtml(formatBytes(culture.labReportImage.compressedSizeBytes))}</div>
                        <div class="btn-row" style="flex-wrap:wrap;">
                          <button type="button" class="btn btn-outline btn-sm" id="btn-lab-cam">${ICONS.camera(15)} ${escapeHtml(t.takePhoto)}</button>
                          <button type="button" class="btn btn-danger btn-sm" id="del-lab-photo">${ICONS.trash(15)} ${escapeHtml(t.remove)}</button>
                        </div>`
                     : culture.labReportPdf?.dataUrl
                     ? `<div class="alert alert-info" style="margin:6px 0;padding:8px 10px;font-size:0.82rem;">
                          ${ICONS.fileText(16)}
                          <span>PDF: <strong>${escapeHtml(culture.labReportPdf.name)}</strong> (${escapeHtml(formatBytes(culture.labReportPdf.sizeBytes))})</span>
                        </div>
                        <button type="button" class="btn btn-danger btn-sm" id="del-lab-pdf">${ICONS.trash(15)} ${escapeHtml(t.remove)}</button>`
                     : `<div class="btn-row" style="flex-wrap:wrap;">
                          <button type="button" class="btn btn-outline btn-sm" id="btn-lab-cam">
                            ${ICONS.camera(15)} ${escapeHtml(t.takePhoto)}
                          </button>
                          <button type="button" class="btn btn-outline btn-sm" id="btn-lab-gal">
                            ${ICONS.image(15)} ${escapeHtml(t.chooseGalleryOrPdf)}
                          </button>
                        </div>`
                 }
               </div>`
            : ''
        }
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${escapeHtml(t.altTitle)}</div>
        <div class="alert alert-warn" style="font-size:0.79rem;padding:8px 10px;">
          ${ICONS.alert(16)}
          <span>${escapeHtml(t.altDisclaimer)}</span>
        </div>

        ${d.alternativeTreatments
          .map(
            (alt, idx) => `
          <div class="sub-card">
            <div class="sub-card-head">
              <span>#${idx + 1} ${escapeHtml(t[`ac_${alt.category}`])}</span>
              <button type="button" class="btn btn-danger btn-sm" style="min-height:32px;padding:4px 8px;" data-del-alt="${alt.id}">${ICONS.trash(14)}</button>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>${escapeHtml(t.altCategoryLabel)}</label>
                <select class="select" data-alt-field="category" data-idx="${idx}">
                  ${['ayurvedic', 'homeopathic', 'herbal_traditional', 'other']
                    .map((c) => `<option value="${c}" ${alt.category === c ? 'selected' : ''}>${escapeHtml(t[`ac_${c}`])}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label>${escapeHtml(t.altNameLabel)}</label>
                <input class="input" type="text" data-alt-field="medicineName" data-idx="${idx}" value="${escapeHtml(alt.medicineName)}" />
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>${escapeHtml(t.altManufacturerLabel)}</label>
                <input class="input" type="text" data-alt-field="manufacturerOrSource" data-idx="${idx}" value="${escapeHtml(alt.manufacturerOrSource)}" />
              </div>
              <div class="field">
                <label>${escapeHtml(t.altPractitionerLabel)}</label>
                <input class="input" type="text" data-alt-field="practitionerDetails" data-idx="${idx}" value="${escapeHtml(alt.practitionerDetails)}" />
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>${escapeHtml(t.altDoseLabel)}</label>
                <input class="input" type="text" data-alt-field="doseIfKnown" data-idx="${idx}" value="${escapeHtml(alt.doseIfKnown)}" />
              </div>
              <div class="field">
                <label>${escapeHtml(t.routeLabel)}</label>
                <select class="select" data-alt-field="route" data-idx="${idx}">
                  ${['oral', 'topical', 'intramammary', 'injectable', 'other']
                    .map((r) => `<option value="${r}" ${alt.route === r ? 'selected' : ''}>${escapeHtml(t[`rt_${r}`])}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label>${escapeHtml(t.durationDaysLabel)}</label>
                <input class="input" type="number" min="1" max="90" inputmode="numeric" data-alt-field="days" data-idx="${idx}" value="${escapeHtml(alt.days ?? '')}" />
              </div>
              <div class="field">
                <label>${escapeHtml(t.altStartDateLabel)}</label>
                <input class="input" type="date" data-alt-field="startDate" data-idx="${idx}" value="${escapeHtml(alt.startDate)}" />
              </div>
            </div>
            <div class="field">
              <label>${escapeHtml(t.outcomeLabel)}</label>
              <select class="select" data-alt-field="outcome" data-idx="${idx}">
                ${['improved', 'no_improvement', 'worsened']
                  .map((o) => `<option value="${o}" ${alt.outcome === o ? 'selected' : ''}>${escapeHtml(t[`altOutcome_${o}`])}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field" style="margin-bottom:0;">
              <label>${escapeHtml(t.notesLabel)}</label>
              <textarea class="textarea" style="min-height:60px;" data-alt-field="notes" data-idx="${idx}">${escapeHtml(alt.notes)}</textarea>
            </div>
          </div>`
          )
          .join('')}

        <button type="button" class="btn btn-outline btn-block btn-sm" id="add-alt-btn">
          ${ICONS.plus(16)} ${escapeHtml(t.addAltBtn)}
        </button>
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline" id="s2-back">${ICONS.arrowLeft(18)} ${escapeHtml(t.back)}</button>
        <button type="button" class="btn btn-teal" id="s2-next">${escapeHtml(t.step3Label)} ${ICONS.arrowRight(18)}</button>
      </div>
    `;

    if (d.hadPreviousAntibiotics) {
      buildPriorChecklistHost(container.querySelector('#prior-checklist-host'));
    }
    if (culture.status === 'yes' && !culture.noGrowth) {
      buildLabChecklistHost(container.querySelector('#lab-sensitive-host'), 'sensitiveAntibiotics', 'lab-s');
      buildLabChecklistHost(container.querySelector('#lab-resistant-host'), 'resistantAntibiotics', 'lab-r');
      buildLabChecklistHost(container.querySelector('#lab-intermediate-host'), 'intermediateAntibiotics', 'lab-i');
    }

    container.querySelectorAll('[data-step-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-step-nav');
        if (target === 'step1') actions.navigate('step1');
        if (target === 'step3') actions.runAndShowDiagnosis();
      });
    });

    container.querySelectorAll('[data-prior-yn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.hadPreviousAntibiotics = btn.getAttribute('data-prior-yn') === 'yes';
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    container.querySelectorAll('[data-del-prior]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-prior');
        d.previousAntibiotics = d.previousAntibiotics.filter((p) => p.id !== id);
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    container.querySelectorAll('[data-prior-field]').forEach((el) => {
      const handler = () => {
        const idx = Number(el.getAttribute('data-idx'));
        const field = el.getAttribute('data-prior-field');
        if (!d.previousAntibiotics[idx]) return;
        d.previousAntibiotics[idx][field] =
          field === 'durationDays' ? (el.value ? Number(el.value) : '') : el.value;
        actions.scheduleAutoSave?.();
      };
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', handler);
    });

    // 3-state Culture status: No / Pending / Yes
    container.querySelectorAll('[data-cult-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const st = btn.getAttribute('data-cult-status');
        culture.status = st;
        culture.performed = st === 'yes';
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    container.querySelector('#cult-nogrowth-btn')?.addEventListener('click', () => {
      culture.noGrowth = !culture.noGrowth;
      if (culture.noGrowth) culture.gramType = 'no_growth';
      else if (culture.gramType === 'no_growth') culture.gramType = 'other';
      actions.scheduleAutoSave?.();
      paint();
    });

    container.querySelector('#c-org')?.addEventListener('input', (e) => {
      culture.organismIdentified = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#c-group')?.addEventListener('change', (e) => {
      culture.organismGroup = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#c-gram')?.addEventListener('change', (e) => {
      culture.gramType = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#c-date')?.addEventListener('change', (e) => {
      culture.labDate = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#c-lab')?.addEventListener('input', (e) => {
      culture.labName = e.target.value;
      actions.scheduleAutoSave?.();
    });

    // FIXED Android Chrome Camera & Gallery/PDF triggers
    container.querySelector('#btn-lab-cam')?.addEventListener('click', () => {
      const inp = container.querySelector('#lab-photo-cam');
      if (inp) { inp.value = ''; inp.click(); }
    });
    container.querySelector('#btn-lab-gal')?.addEventListener('click', () => {
      const inp = container.querySelector('#lab-photo-gal');
      if (inp) { inp.value = ''; inp.click(); }
    });

    const handleLabFile = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
          culture.labReportPdf = await readPdfAsDataUrl(file);
          culture.labReportImage = null;
        } else {
          showToast(t.photoProcessing, 1500);
          culture.labReportImage = await compressImageFile(file, 'lab_report');
          culture.labReportPdf = null;
        }
        e.target.value = '';
        paint();
      } catch (err) {
        showToast(err?.message || 'Unable to process lab report file.');
      }
    };
    container.querySelector('#lab-photo-cam')?.addEventListener('change', handleLabFile);
    container.querySelector('#lab-photo-gal')?.addEventListener('change', handleLabFile);
    container.querySelector('#del-lab-photo')?.addEventListener('click', () => {
      culture.labReportImage = null;
      paint();
    });
    container.querySelector('#del-lab-pdf')?.addEventListener('click', () => {
      culture.labReportPdf = null;
      paint();
    });

    // Alternative treatments
    container.querySelector('#add-alt-btn')?.addEventListener('click', () => {
      d.alternativeTreatments.push({
        id: `alt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        category: 'ayurvedic',
        medicineName: '',
        manufacturerOrSource: '',
        practitionerDetails: '',
        doseIfKnown: '',
        route: 'oral',
        days: '',
        startDate: '',
        outcome: 'no_improvement',
        notes: '',
      });
      paint();
    });

    container.querySelectorAll('[data-del-alt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-alt');
        d.alternativeTreatments = d.alternativeTreatments.filter((a) => a.id !== id);
        paint();
      });
    });

    container.querySelectorAll('[data-alt-field]').forEach((el) => {
      const handler = () => {
        const idx = Number(el.getAttribute('data-idx'));
        const field = el.getAttribute('data-alt-field');
        if (!d.alternativeTreatments[idx]) return;
        d.alternativeTreatments[idx][field] =
          field === 'days' ? (el.value ? Number(el.value) : '') : el.value;
        actions.scheduleAutoSave?.();
      };
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', handler);
    });

    container.querySelector('#btn-manual-save')?.addEventListener('click', () => {
      actions.manualSaveCurrentCase?.();
    });

    container.querySelector('#s2-back')?.addEventListener('click', () => actions.navigate('step1'));
    container.querySelector('#s2-next')?.addEventListener('click', () => actions.runAndShowDiagnosis());
  };

  paint();
}
