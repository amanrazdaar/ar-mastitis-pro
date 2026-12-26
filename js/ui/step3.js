import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { RESEARCH_SOURCES } from '../data/researchSources.js';
import {
  VERIFY_PRODUCT_MSG_EN,
  VERIFY_PRODUCT_MSG_HI,
  formatMedicineName,
} from '../data/medicines.js';
import { getTranslations } from '../i18n/index.js';
import { exportCasePdf } from '../utils/pdfExport.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, renderSaveBarHtml, showToast, state } from './store.js';
import { renderStepperHtml } from './step1.js';

function getResultStatusClass(status) {
  if (status === 'LAB CONFIRMED') return 'badge-teal';
  if (status === 'CULTURE PENDING') return 'badge-amber';
  return 'badge-blue';
}

function getSeverityBadgeClass(severity) {
  if (severity === 'emergency') return 'badge-emergency';
  if (severity === 'severe') return 'badge-severe';
  if (severity === 'moderate') return 'badge-moderate';
  return 'badge-mild';
}

export function renderStep3(container, actions) {
  const lang = state.settings.language;
  const isHi = lang === 'hi';
  const t = getTranslations(lang);
  const mode = state.settings.mode;
  const record = state.activeCaseRecord;

  if (!record) {
    container.innerHTML = `<div class="card"><p>${escapeHtml(t.noResults)}</p><button type="button" class="btn btn-primary" id="s3-go1">${escapeHtml(t.startNewExam)}</button></div>`;
    container.querySelector('#s3-go1')?.addEventListener('click', () => actions.startNewExam());
    return;
  }

  const d = record.diagnosis || {};
  const tx = record.treatmentPlan || {};
  const disease = DISEASE_KNOWLEDGE_BASE[d.primaryCondition];
  const verifyMsg = isHi ? VERIFY_PRODUCT_MSG_HI : VERIFY_PRODUCT_MSG_EN;
  const regEv = d.regionalEvidence;
  const comparison = record.cultureComparison;

  const paint = () => {
    container.innerHTML = `
      ${renderStepperHtml(3, t)}
      ${renderSaveBarHtml(t, ICONS.save(15))}

      ${
        d.isEmergency || d.emergencyOverride
          ? `<div class="card" style="border:2px solid var(--sev-em-border);background:var(--sev-em-bg);">
               <div class="card-title" style="color:var(--sev-em-fg);margin-bottom:6px;">
                 ${ICONS.alert(22)} ${escapeHtml(t.emergencyBannerTitle)}
               </div>
               ${(isHi ? tx.emergencyWarningsHi || [] : tx.emergencyWarningsEn || [])
                 .map((w) => `<p style="margin:0 0 6px;font-weight:700;color:var(--sev-em-fg);font-size:0.9rem;">• ${escapeHtml(w)}</p>`)
                 .join('')}
             </div>`
          : ''
      }

      <!-- 1-5: Animal Details, Clinical Diagnosis, Severity, Possible Pathogen, Evidence & Status -->
      <div class="card">
        <div class="card-header">
          <div>
            <span class="small" style="font-weight:700;">${escapeHtml(record.caseNumber)} · ${escapeHtml(record.animal?.animalId || '—')}</span>
            <h2 style="margin-top:2px;">${escapeHtml(disease ? (isHi ? disease.nameHi : disease.nameEn) : d.primaryCondition)}</h2>
          </div>
          <span class="badge ${getSeverityBadgeClass(d.severity)}">${escapeHtml(t[`sev_${d.severity}`] || d.severity)}</span>
        </div>

        <div class="badge-row" style="margin-bottom:10px;">
          <span class="badge ${getResultStatusClass(d.resultStatus)}">${escapeHtml(d.resultStatus || 'TENTATIVE')}</span>
          <span class="badge badge-blue">${escapeHtml(t[`conf_${d.confidenceCategory}`] || t[`ev_${d.evidenceLevel}`] || d.confidenceCategory)}</span>
          <span class="badge badge-blue">${escapeHtml(record.animal?.species === 'buffalo' ? t.buffalo : t.cow)} · ${escapeHtml(t[`state_${d.state || record.animal?.state || 'Haryana'}`] || d.state || 'Haryana')}</span>
        </div>

        <p style="font-size:0.9rem;margin:0 0 10px;">${escapeHtml(disease ? (isHi ? disease.summaryHi : disease.summaryEn) : '')}</p>

        <div class="kv-grid">
          <div class="kv-box">
            <div class="kv-label">${escapeHtml(t.suspectedPathogen)}</div>
            <div class="kv-value">${escapeHtml(t[`pg_${d.suspectedPathogen}`] || d.suspectedPathogen || '—')}</div>
          </div>
          <div class="kv-box">
            <div class="kv-label">${escapeHtml(t.confidenceCategoryLabel)}</div>
            <div class="kv-value">${escapeHtml(t[`conf_${d.confidenceCategory}`] || '—')}</div>
          </div>
        </div>

        ${
          d.suspectedPathogenCandidates?.length > 1
            ? `<div style="margin-top:8px;">
                 <span class="small" style="font-weight:700;">${escapeHtml(t.possiblePathogenGroupsLabel)}:</span>
                 <div class="badge-row" style="margin-top:4px;">
                   ${d.suspectedPathogenCandidates
                     .map((p) => `<span class="badge badge-blue">${escapeHtml(t[`pg_${p}`] || p)}</span>`)
                     .join('')}
                 </div>
               </div>`
            : ''
        }

        ${
          d.differentials?.length
            ? `<div style="margin-top:12px;">
                 <div class="small" style="font-weight:800;color:var(--blue-900);margin-bottom:4px;">${escapeHtml(t.differentialDiagnosis)}</div>
                 ${d.differentials
                   .map((diff) => {
                     const dd = DISEASE_KNOWLEDGE_BASE[diff.diseaseId];
                     return `<div class="sub-card" style="padding:8px 10px;margin-bottom:6px;">
                       <strong>${escapeHtml(dd ? (isHi ? dd.nameHi : dd.nameEn) : diff.diseaseId)}</strong>
                       <div class="small">${escapeHtml(isHi ? diff.reasonHi : diff.reasonEn)}</div>
                     </div>`;
                   })
                   .join('')}
               </div>`
            : ''
        }

        ${
          d.insufficientInfo
            ? `<div style="margin-top:10px;">
                 <button type="button" class="btn btn-primary btn-sm" id="s3-fix-step1">${ICONS.arrowLeft(14)} ${escapeHtml(t.completeStep1Btn)}</button>
               </div>`
            : ''
        }
      </div>

      <!-- Post-Culture Comparison Card (when culture was added later!) -->
      ${
        record.originalPreliminaryAssessment && comparison
          ? `<div class="card" style="border:2px solid ${comparison.hasMismatch ? 'var(--sev-mod-border)' : 'var(--teal-500)'};">
               <div class="card-title" style="margin-bottom:6px;">
                 ${ICONS.flask(18)} ${escapeHtml(t.cultureComparisonTitle)}
               </div>
               <div class="grid-2">
                 <div class="sub-card" style="margin:0;padding:8px;">
                   <div class="small" style="font-weight:700;">${escapeHtml(t.originalPreliminaryLabel)}</div>
                   <div><strong>${escapeHtml(record.originalPreliminaryAssessment.diagnosis?.resultStatus || 'TENTATIVE')}</strong></div>
                   <div class="small">${escapeHtml(t[`pg_${record.originalPreliminaryAssessment.diagnosis?.suspectedPathogen}`] || '—')}</div>
                 </div>
                 <div class="sub-card" style="margin:0;padding:8px;">
                   <div class="small" style="font-weight:700;">${escapeHtml(t.revisedPostCultureLabel)}</div>
                   <div><strong>${escapeHtml(d.resultStatus || 'LAB CONFIRMED')}</strong></div>
                   <div class="small">${escapeHtml(t[`pg_${d.suspectedPathogen}`] || '—')}</div>
                 </div>
               </div>
               ${
                 comparison.hasMismatch
                   ? `<div class="alert alert-warn" style="margin-top:8px;margin-bottom:0;font-size:0.82rem;">
                        ${ICONS.alert(16)}
                        <div>
                          <strong>${escapeHtml(t.shortlistMismatchWarning)}</strong>
                          ${comparison.mismatches.map((m) => `<div>• ${escapeHtml(isHi ? m.reasonHi : m.reasonEn)}</div>`).join('')}
                        </div>
                      </div>`
                   : ''
               }
             </div>`
          : ''
      }

      <!-- 6-13: Treatment Options (Vet Mode ONLY — strictly hidden in Farmer Mode!) -->
      ${
        mode === 'vet'
          ? `<div class="card">
               <div class="card-title" style="margin-bottom:6px;">${ICONS.shield(18)} ${escapeHtml(t.treatmentSectionTitle)}</div>
               <p style="font-size:0.88rem;font-weight:600;color:var(--blue-900);margin:0 0 8px;">
                 ${escapeHtml(isHi ? tx.summaryHi : tx.summaryEn)}
               </p>

               ${
                 tx.regulatoryFilteredCount > 0
                   ? `<div class="alert alert-warn" style="font-size:0.8rem;padding:8px 10px;">
                        ${ICONS.shield(16)}
                        <span>${escapeHtml(t.regulatoryFilteredNotice.replace('{count}', String(tx.regulatoryFilteredCount)))}</span>
                      </div>`
                   : ''
               }

               ${
                 tx.recommendations?.length
                   ? tx.recommendations
                       .map(
                         (rec, i) => `
                         <div class="rx-card ${i === 0 ? 'top' : ''}">
                           <div class="rx-rank">${escapeHtml(i === 0 ? t.topChoiceBadge : t.secondChoiceBadge)}</div>
                           <h3 class="rx-title" style="font-size:1.22rem;margin:2px 0 4px;">${escapeHtml(isHi ? rec.medicineNameHi : rec.medicineName)}</h3>
                           <div class="small" style="font-weight:600;color:var(--blue-800);margin-bottom:6px;">
                             ${escapeHtml(t.activeIngredientsLabel)}: ${escapeHtml((rec.activeIngredients || []).join(' + ') || '—')}
                           </div>
                           <div class="rx-meta">
                             <div><strong>${escapeHtml(t.routeLabel)}:</strong> ${escapeHtml(t[`rt_${rec.route}`] || rec.route)} ${rec.formulation ? `· ${escapeHtml(rec.formulation)}` : ''}</div>
                             <div><strong>${escapeHtml(t.reasonLabel)}:</strong> ${escapeHtml(isHi ? rec.rationaleHi : rec.rationaleEn)}</div>
                             <div><strong>${escapeHtml(t.coverageLabel)}:</strong> ${escapeHtml(isHi ? rec.organismCoverageHi : rec.organismCoverageEn)}</div>
                             <div><strong>${escapeHtml(t.doseDurationLabel)}:</strong> ${escapeHtml(isHi ? rec.doseAndDurationHi : rec.doseAndDurationEn)}</div>
                             <div><strong>${escapeHtml(t.milkWithdrawalLabel)}:</strong> <span style="color:${rec.milkWithdrawalVerified ? 'var(--sev-mild-fg)' : 'var(--sev-mod-fg)'};font-weight:700;">${escapeHtml(isHi ? (rec.milkWithdrawalHi || verifyMsg) : (rec.milkWithdrawalEn || verifyMsg))}</span></div>
                             <div><strong>${escapeHtml(t.meatWithdrawalLabel)}:</strong> <span style="color:${rec.meatWithdrawalVerified ? 'var(--sev-mild-fg)' : 'var(--sev-mod-fg)'};font-weight:700;">${escapeHtml(isHi ? (rec.meatWithdrawalHi || verifyMsg) : (rec.meatWithdrawalEn || verifyMsg))}</span></div>
                             <div><strong>${escapeHtml(t.contraindicationsLabel)}:</strong> ${escapeHtml(isHi ? rec.contraindicationsHi : rec.contraindicationsEn)}</div>
                           </div>
                           ${
                             rec.cautionsEn?.length
                               ? `<div class="small" style="margin-top:6px;color:var(--sev-mod-fg);">
                                    ${(isHi ? rec.cautionsHi : rec.cautionsEn).map((c) => `<div>• ${escapeHtml(c)}</div>`).join('')}
                                  </div>`
                               : ''
                           }
                         </div>`
                       )
                       .join('')
                   : `<div class="alert alert-warn" style="margin-bottom:8px;">
                        ${ICONS.info(16)}
                        <span>${escapeHtml(isHi ? (tx.whyNotTwoChoicesHi || tx.summaryHi) : (tx.whyNotTwoChoicesEn || tx.summaryEn))}</span>
                      </div>`
               }

               ${
                 tx.recommendations?.length === 1 && (tx.whyNotTwoChoicesEn || tx.whyNotTwoChoicesHi)
                   ? `<p class="small" style="margin-top:4px;color:var(--blue-800);">${escapeHtml(isHi ? tx.whyNotTwoChoicesHi : tx.whyNotTwoChoicesEn)}</p>`
                   : ''
               }

               ${
                 tx.excludedMedicines?.length
                   ? `<details style="margin-top:10px;">
                        <summary class="small" style="font-weight:700;cursor:pointer;">${escapeHtml(t.excludedTitle)} (${tx.excludedMedicines.length})</summary>
                        <ul style="margin:6px 0 0;padding-left:18px;font-size:0.8rem;">
                          ${tx.excludedMedicines
                            .map((ex) => `<li><strong>${escapeHtml(isHi ? ex.medicineNameHi : ex.medicineName)}:</strong> ${escapeHtml(isHi ? ex.detailHi : ex.detailEn)}</li>`)
                            .join('')}
                        </ul>
                      </details>`
                   : ''
               }
             </div>`
          : `<div class="card" style="border-left:4px solid var(--teal-500);">
               <div class="card-title" style="margin-bottom:8px;">${ICONS.shield(18)} ${escapeHtml(t.farmerSafetyTitle)}</div>
               <ul style="margin:0;padding-left:18px;font-size:0.9rem;">
                 ${(isHi ? tx.farmerGuidanceHi : tx.farmerGuidanceEn)
                   .map((g) => `<li style="margin-bottom:6px;">${escapeHtml(g)}</li>`)
                   .join('')}
               </ul>
             </div>`
      }

      <!-- 8-9: Reasons & Previous Treatment Influence -->
      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.info(18)} ${escapeHtml(t.reasonsBehindTitle)}</div>
        ${
          d.previousTreatmentInfluenceEn
            ? `<div class="alert alert-info" style="font-size:0.82rem;padding:8px 10px;">
                 ${ICONS.stethoscope(16)}
                 <span><strong>${escapeHtml(t.prevTxInfluenceLabel)}:</strong> ${escapeHtml(isHi ? d.previousTreatmentInfluenceHi : d.previousTreatmentInfluenceEn)}</span>
               </div>`
            : ''
        }
        <ul style="margin:0;padding-left:18px;font-size:0.85rem;">
          ${(d.ruleExplanations || [])
            .map((r) => `<li style="margin-bottom:5px;">${escapeHtml(isHi ? r.textHi : r.textEn)}</li>`)
            .join('')}
        </ul>
      </div>

      <!-- 10: Supporting Regional Research (STRICTLY Haryana vs Punjab separated) -->
      ${
        regEv
          ? `<div class="card">
               <div class="card-title" style="margin-bottom:6px;">${ICONS.fileText(18)} ${escapeHtml(t.regionalResearchTitle)} — ${escapeHtml(t[`state_${regEv.state}`] || regEv.state)}</div>
               <p class="small" style="margin-bottom:6px;">${escapeHtml(t.regionalDataCaveat)}</p>
               ${
                 regEv.studies?.length
                   ? regEv.studies
                       .slice(0, 4)
                       .map(
                         (s) => `<div class="sub-card" style="padding:8px 10px;margin-bottom:6px;">
                           <strong style="font-size:0.83rem;">${escapeHtml(s.title)}</strong>
                           <div class="badge-row" style="margin-top:3px;">
                             <span class="badge badge-blue" style="font-size:0.65rem;">${escapeHtml(s.state)}</span>
                             <span class="badge badge-teal" style="font-size:0.65rem;">Grade ${escapeHtml(s.evidenceGrade || 'D')}</span>
                             <span class="badge badge-amber" style="font-size:0.65rem;">${escapeHtml(s.verificationStatus)}</span>
                           </div>
                           ${s.limitations ? `<div class="small" style="margin-top:2px;">${escapeHtml(s.limitations)}</div>` : ''}
                         </div>`
                       )
                       .join('')
                   : `<p class="small">${escapeHtml(t.noRegionalStudiesYet)}</p>`
               }
             </div>`
          : ''
      }

      <!-- 14-15: Supportive Care & Further Diagnostic Tests -->
      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.stethoscope(18)} ${escapeHtml(t.supportiveAndTestsTitle)}</div>
        <div class="small" style="font-weight:700;color:var(--blue-900);margin-bottom:4px;">${escapeHtml(t.supportiveCareLabel)}</div>
        <ul style="margin:0 0 10px;padding-left:18px;font-size:0.84rem;">
          ${(isHi ? (tx.supportiveCareHi || tx.adjunctiveConsiderationsHi || []) : (tx.supportiveCareEn || tx.adjunctiveConsiderationsEn || []))
            .map((s) => `<li style="margin-bottom:4px;">${escapeHtml(s)}</li>`)
            .join('')}
        </ul>
        <div class="small" style="font-weight:700;color:var(--blue-900);margin-bottom:4px;">${escapeHtml(t.recommendedInvestigations)}</div>
        <ul style="margin:0;padding-left:18px;font-size:0.84rem;">
          ${(d.recommendedInvestigations || [])
            .map((id) => `<li style="margin-bottom:4px;">${escapeHtml(t[id] || id)}</li>`)
            .join('')}
        </ul>
      </div>

      <!-- 16-17: Culture Update & REAL PDF Export -->
      <div class="card">
        <div class="btn-row" style="flex-direction:column;gap:8px;">
          <button type="button" class="btn btn-teal btn-block" id="s3-pdf-download">
            ${ICONS.download(18)} ${escapeHtml(t.exportVetPdfBtn)}
          </button>
          <div class="btn-row">
            <button type="button" class="btn btn-outline btn-sm" id="s3-pdf-share">
              ${ICONS.share(15)} ${escapeHtml(t.sharePdfBtn)}
            </button>
            <button type="button" class="btn btn-outline btn-sm" id="s3-update-culture">
              ${ICONS.flask(15)} ${escapeHtml(t.updateCultureBtn)}
            </button>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-outline btn-sm" id="s3-edit">
              ${ICONS.arrowLeft(15)} ${escapeHtml(t.edit)}
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="s3-new">
              ${ICONS.plus(15)} ${escapeHtml(t.startNewExam)}
            </button>
          </div>
        </div>
      </div>

      <!-- Mandatory Section 21 Disclaimer -->
      <div class="disclaimer-box" style="margin-bottom:16px;">
        <strong>${escapeHtml(t.disclaimerTitle)}</strong>
        <p style="margin:4px 0 0;font-size:0.8rem;">${escapeHtml(t.masterDisclaimerText)}</p>
      </div>
    `;

    container.querySelectorAll('[data-step-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-step-nav');
        if (target === 'step1') actions.editSavedCase(record.id, 'step1');
        if (target === 'step2') actions.editSavedCase(record.id, 'step2');
      });
    });

    container.querySelector('#btn-manual-save')?.addEventListener('click', () => {
      actions.manualSaveCurrentCase?.();
    });
    container.querySelector('#s3-fix-step1')?.addEventListener('click', () => actions.editSavedCase(record.id, 'step1'));
    container.querySelector('#s3-edit')?.addEventListener('click', () => actions.editSavedCase(record.id, 'step1'));
    container.querySelector('#s3-new')?.addEventListener('click', () => actions.startNewExam());

    container.querySelector('#s3-update-culture')?.addEventListener('click', () => {
      state.cultureUpdateCaseId = record.id;
      actions.navigate('cultureUpdate');
    });

    const handlePdf = async (actionType) => {
      showToast(t.pdfGenerating, 2500);
      try {
        const res = await exportCasePdf(record, lang, mode, actionType);
        showToast(`${t.pdfReadyToast} (${res.filename})`, 3200);
      } catch (err) {
        showToast(`${t.pdfFailedToast}: ${err?.message || ''}`, 3500);
      }
    };

    container.querySelector('#s3-pdf-download')?.addEventListener('click', () => handlePdf('download'));
    container.querySelector('#s3-pdf-share')?.addEventListener('click', () => handlePdf('share'));
  };

  paint();
}
