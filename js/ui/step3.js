import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { RESEARCH_SOURCES } from '../data/researchSources.js';
import { getTranslations } from '../i18n/index.js';
import { exportCasePdf } from '../utils/pdfExport.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, showToast, state } from './store.js';
import { renderStepperHtml } from './step1.js';

export function renderStep3(container, actions) {
  const lang = state.settings.language;
  const mode = state.settings.mode;
  const t = getTranslations(lang);
  const record = state.activeCaseRecord;

  if (!record) {
    actions.navigate('step1');
    return;
  }

  const d = record.diagnosis;
  const plan = record.treatmentPlan;
  const primary = DISEASE_KNOWLEDGE_BASE[d.primaryCondition];

  const primaryTitle = primary ? (lang === 'hi' ? primary.nameHi : primary.nameEn) : d.primaryCondition;
  const primarySummary = primary ? (lang === 'hi' ? primary.summaryHi : primary.summaryEn) : '';
  const primaryNext = primary ? (lang === 'hi' ? primary.nextStepHi : primary.nextStepEn) : '';

  const allSources = Array.from(
    new Set([...(d.sourceIds || []), ...(plan.recommendations || []).flatMap((r) => r.sourceIds || [])])
  )
    .map((id) => RESEARCH_SOURCES[id])
    .filter(Boolean);

  container.innerHTML = `
    ${renderStepperHtml(3, t)}

    ${
      d.isEmergency
        ? `<div class="emergency-banner" role="alert">
             <h3>${ICONS.alert(22)} ${escapeHtml(t.sev_emergency.toUpperCase())}</h3>
             ${(lang === 'hi' ? plan.emergencyWarningsHi : plan.emergencyWarningsEn)
               .map((w) => `<p style="margin:4px 0;font-weight:700;font-size:0.9rem;">${escapeHtml(w)}</p>`)
               .join('')}
           </div>`
        : plan.immAloneInadequate
        ? `<div class="alert alert-danger" role="alert">
             ${ICONS.alert(18)}
             <span><strong>${escapeHtml(t.immAloneWarning)}</strong></span>
           </div>`
        : ''
    }

    <div class="diag-card sev-${d.severity}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <span class="diag-label">${escapeHtml(t.primaryConditionTitle)}</span>
        <span class="badge badge-${d.severity}">${escapeHtml(t[`sev_${d.severity}`])}</span>
      </div>
      <div class="diag-headline">${escapeHtml(primaryTitle)}</div>
      <p class="muted" style="margin-bottom:6px;">${escapeHtml(primarySummary)}</p>
      <p style="font-size:0.86rem;font-weight:700;color:var(--blue-900);margin:0;">${escapeHtml(primaryNext)}</p>

      <div class="badge-row">
        <span class="badge badge-blue">${escapeHtml(t.caseIdLabel)}: ${escapeHtml(record.caseNumber)}</span>
        <span class="badge badge-blue">${escapeHtml(record.animal.animalId || '—')} · ${escapeHtml(t[record.animal.species])}</span>
        ${
          d.isLabConfirmed
            ? `<span class="badge badge-mild">${ICONS.check(12)} ${escapeHtml(t.labConfirmedBadge)}</span>`
            : `<span class="badge badge-moderate">${ICONS.alert(12)} ${escapeHtml(t.notConfirmedBadge)}</span>`
        }
        ${d.isChronicTissueDamage ? `<span class="badge badge-moderate">${escapeHtml(t.chronicDamageBadge)}</span>` : ''}
        ${d.isSystemicIllness ? `<span class="badge badge-emergency">${escapeHtml(t.systemicBadge)}</span>` : `<span class="badge badge-teal">${escapeHtml(t.localOnlyBadge)}</span>`}
        ${d.requiresCMTOrSCC ? `<span class="badge badge-moderate">${escapeHtml(t.cmtRequiredBadge)}</span>` : ''}
      </div>

      <div class="meta-grid">
        <div class="meta-box">
          <div class="k">${escapeHtml(t.suspectedPathogenTitle)}</div>
          <div class="v">${escapeHtml(t[`pg_${d.suspectedPathogen}`] || d.suspectedPathogen)}</div>
          ${
            !d.isLabConfirmed && d.suspectedPathogenCandidates?.length > 1
              ? `<div class="small">${d.suspectedPathogenCandidates
                  .map((p) => escapeHtml(t[`pg_${p}`] || p))
                  .join(' · ')}</div>`
              : ''
          }
        </div>
        <div class="meta-box">
          <div class="k">${escapeHtml(t.evidenceLevelTitle)}</div>
          <div class="v">${escapeHtml(t[`ev_${d.evidenceLevel}`])}</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.stethoscope(18)} ${escapeHtml(t.differentialTitle)}</div>
      ${
        d.differentials?.length
          ? `<ul style="margin:0;padding-left:18px;font-size:0.9rem;">
              ${d.differentials
                .map((df) => {
                  const ent = DISEASE_KNOWLEDGE_BASE[df.diseaseId];
                  const name = ent ? (lang === 'hi' ? ent.nameHi : ent.nameEn) : df.diseaseId;
                  const reason = lang === 'hi' ? df.reasonHi : df.reasonEn;
                  return `<li style="margin-bottom:6px;"><strong>${escapeHtml(name)}</strong> — ${escapeHtml(reason)}</li>`;
                })
                .join('')}
            </ul>`
          : `<p class="muted" style="margin:0;">${escapeHtml(t.noDifferentials)}</p>`
      }
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.flask(18)} ${escapeHtml(t.investigationsTitle)}</div>
      <ul style="margin:0;padding-left:18px;font-size:0.9rem;">
        ${(d.recommendedInvestigations || [])
          .map((k) => `<li style="margin-bottom:5px;">${escapeHtml(t[k] || k)}</li>`)
          .join('')}
      </ul>
    </div>

    ${
      mode === 'farmer'
        ? `<div class="card" style="border:2px solid var(--teal-600);">
             <div class="card-title" style="margin-bottom:8px;color:var(--teal-700);">
               ${ICONS.shield(18)} ${escapeHtml(t.farmerSectionTitle)}
             </div>
             <div class="alert alert-warn" style="margin-bottom:10px;">
               ${ICONS.alert(16)}
               <span>${escapeHtml(t.farmerNoPrescriptionWarning)}</span>
             </div>
             <ul style="margin:0;padding-left:18px;font-size:0.92rem;">
               ${(lang === 'hi' ? plan.farmerGuidanceHi : plan.farmerGuidanceEn)
                 .map((g) => `<li style="margin-bottom:6px;">${escapeHtml(g)}</li>`)
                 .join('')}
             </ul>
           </div>`
        : `<div class="card">
             <div class="card-title" style="margin-bottom:4px;">${ICONS.shield(18)} ${escapeHtml(t.treatmentSectionTitle)}</div>
             <p class="small" style="font-weight:700;color:var(--blue-800);margin-bottom:8px;">${escapeHtml(t.decisionSupportNote)}</p>
             <div class="alert ${plan.recommendationStatus === 'emergency_vet_first' ? 'alert-danger' : plan.recommendationStatus === 'lab_guided' ? 'alert-success' : 'alert-warn'}">
               ${ICONS.info(18)}
               <span>${escapeHtml(lang === 'hi' ? plan.summaryHi : plan.summaryEn)}</span>
             </div>

             ${
               plan.regulatoryFilteredCount > 0
                 ? `<div class="alert alert-info" style="font-size:0.82rem;">
                      ${ICONS.shield(16)}
                      <span>${escapeHtml(t.regulatoryWithheldPrefix)} <strong>${plan.regulatoryFilteredCount}</strong> ${escapeHtml(t.regulatoryWithheldSuffix)}</span>
                    </div>`
                 : ''
             }

             ${(plan.recommendations || [])
               .map(
                 (rec) => `
               <div class="rx-card ${rec.rank === 'second_choice' ? 'second' : ''}">
                 <div class="rx-header">
                   <span class="badge ${rec.rank === 'top_choice' ? 'badge-teal' : 'badge-blue'}">
                     ${escapeHtml(rec.rank === 'top_choice' ? t.topChoice : t.secondChoice)}
                   </span>
                   <span class="badge ${rec.cultureSensitivityMatch === 'sensitive' ? 'badge-mild' : 'badge-moderate'}">
                     ${escapeHtml(t[`cm_${rec.cultureSensitivityMatch}`])}
                   </span>
                 </div>
                 <div class="rx-name">${escapeHtml(lang === 'hi' ? rec.medicineNameHi || rec.medicineName : rec.medicineName)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.activeIngredientsShort)}:</strong> ${escapeHtml((rec.activeIngredients || []).join(' + '))}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.whyConsidered)}:</strong> ${escapeHtml(lang === 'hi' ? rec.rationaleHi : rec.rationaleEn)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.organismCoverage)}:</strong> ${escapeHtml(lang === 'hi' ? rec.organismCoverageHi : rec.organismCoverageEn)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.routeLabel)}:</strong> ${escapeHtml(t[`rt_${rec.route}`] || rec.route)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.doseDurationLabel)}:</strong> <span style="color:var(--sev-mod-fg);font-weight:700;">${escapeHtml(lang === 'hi' ? rec.doseAndDurationHi : rec.doseAndDurationEn)}</span></div>
                 <div class="rx-row"><strong>${escapeHtml(t.milkWithdrawalLabel)}:</strong> ${escapeHtml(lang === 'hi' ? rec.milkWithdrawalHi : rec.milkWithdrawalEn)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.meatWithdrawalLabel)}:</strong> ${escapeHtml(lang === 'hi' ? rec.meatWithdrawalHi : rec.meatWithdrawalEn)}</div>
                 <div class="rx-row"><strong>${escapeHtml(t.contraindicationsLabel)}:</strong> ${escapeHtml(lang === 'hi' ? rec.contraindicationsHi : rec.contraindicationsEn)}</div>
                 ${
                   (lang === 'hi' ? rec.cautionsHi : rec.cautionsEn)?.length
                     ? `<div class="rx-row">
                          <ul style="margin:2px 0;padding-left:18px;color:var(--sev-mod-fg);font-size:0.83rem;">
                            ${(lang === 'hi' ? rec.cautionsHi : rec.cautionsEn).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
                          </ul>
                        </div>`
                     : ''
                 }
               </div>`
               )
               .join('')}

             ${
               (plan.recommendations || []).length < 2 && (lang === 'hi' ? plan.whyNotTwoChoicesHi : plan.whyNotTwoChoicesEn)
                 ? `<div class="alert alert-warn" style="font-size:0.84rem;">
                      ${ICONS.info(16)}
                      <div>
                        <strong>${escapeHtml(t.whyNotTwoTitle)}:</strong>
                        <div style="margin-top:2px;">${escapeHtml(lang === 'hi' ? plan.whyNotTwoChoicesHi : plan.whyNotTwoChoicesEn)}</div>
                      </div>
                    </div>`
                 : ''
             }

             <h4 style="margin:12px 0 6px;font-size:0.9rem;">${escapeHtml(t.adjunctiveTitle)}</h4>
             <ul style="margin:0 0 10px;padding-left:18px;font-size:0.85rem;">
               ${(lang === 'hi' ? plan.adjunctiveConsiderationsHi : plan.adjunctiveConsiderationsEn)
                 .map((a) => `<li style="margin-bottom:4px;">${escapeHtml(a)}</li>`)
                 .join('')}
             </ul>

             ${
               plan.excludedMedicines?.filter((ex) => ex.reason !== 'prohibited_regulatory').length
                 ? `<h4 style="margin:10px 0 6px;font-size:0.9rem;color:var(--sev-em-fg);">${ICONS.ban(15)} ${escapeHtml(t.excludedTitle)}</h4>
                    ${plan.excludedMedicines
                      .filter((ex) => ex.reason !== 'prohibited_regulatory')
                      .map(
                        (ex) => `<div class="sub-card" style="padding:8px 10px;margin-bottom:6px;background:#fffafa;border-color:#f5c2c2;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <strong>${escapeHtml(lang === 'hi' ? ex.medicineNameHi || ex.medicineName : ex.medicineName)}</strong>
                            <span class="badge badge-emergency">${escapeHtml(t[`ex_${ex.reason}`] || ex.reason)}</span>
                          </div>
                          <div class="small" style="color:#6c1d1d;margin-top:2px;">${escapeHtml(lang === 'hi' ? ex.detailHi : ex.detailEn)}</div>
                        </div>`
                      )
                      .join('')}`
                 : ''
             }
           </div>`
    }

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.info(18)} ${escapeHtml(t.reasoningTitle)}</div>
      <ul style="margin:0;padding-left:18px;font-size:0.86rem;">
        ${(d.ruleExplanations || [])
          .map((r) => `<li style="margin-bottom:6px;">${escapeHtml(lang === 'hi' ? r.textHi : r.textEn)}</li>`)
          .join('')}
      </ul>
    </div>

    ${
      record.symptoms.milkPhoto1?.dataUrl || record.symptoms.milkPhoto2?.dataUrl
        ? `<div class="card">
             <div class="card-title" style="margin-bottom:6px;">${ICONS.image(18)} ${escapeHtml(t.milkPhotosTitle)}</div>
             <p class="small" style="margin-bottom:8px;">${escapeHtml(t.milkPhotosWarning)}</p>
             <div class="photo-grid">
               ${record.symptoms.milkPhoto1?.dataUrl ? `<figure style="margin:0;"><img src="${record.symptoms.milkPhoto1.dataUrl}" class="photo-preview" alt="${escapeHtml(t.photo1Label)}" /><figcaption class="small">${escapeHtml(t.photo1Label)}</figcaption></figure>` : ''}
               ${record.symptoms.milkPhoto2?.dataUrl ? `<figure style="margin:0;"><img src="${record.symptoms.milkPhoto2.dataUrl}" class="photo-preview" alt="${escapeHtml(t.photo2Label)}" /><figcaption class="small">${escapeHtml(t.photo2Label)}</figcaption></figure>` : ''}
             </div>
           </div>`
        : ''
    }

    <div class="card">
      <div class="card-title" style="margin-bottom:10px;">${ICONS.fileText(18)} ${escapeHtml(t.exportPdf)}</div>
      <button type="button" class="btn btn-primary btn-block" id="s3-save-btn" style="margin-bottom:10px;">
        ${ICONS.save(18)} ${escapeHtml(t.saveCase)}
      </button>
      <div class="btn-row" style="margin-bottom:8px;">
        <button type="button" class="btn btn-teal" id="s3-pdf-share">
          ${ICONS.share(17)} ${escapeHtml(t.sharePdf)}
        </button>
        <button type="button" class="btn btn-outline" id="s3-pdf-download">
          ${ICONS.download(17)} ${escapeHtml(t.downloadPdf)}
        </button>
      </div>
      <button type="button" class="btn btn-outline btn-block btn-sm" id="s3-pdf-print">
        ${ICONS.printer(16)} ${escapeHtml(t.printPdf)}
      </button>
    </div>

    <div class="disclaimer-box" style="margin-bottom:14px;">
      <strong style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
        ${ICONS.alert(16)} ${escapeHtml(t.disclaimerTitle)}
      </strong>
      <p style="margin:0 0 4px;">${escapeHtml(t.disclaimerIntro)}</p>
      <ol>${t.disclaimerPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ol>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:6px;">${escapeHtml(t.referenceSourcesTitle)}</div>
      <ul class="source-list">
        ${allSources
          .map(
            (s) => `<li>
              <strong>${escapeHtml(s.title)}</strong> (${escapeHtml(s.year)})<br/>
              <span class="small">${escapeHtml(s.authorsOrOrg)}</span>
            </li>`
          )
          .join('')}
      </ul>
    </div>

    <div class="step-actions">
      <button type="button" class="btn btn-outline" id="s3-edit">${ICONS.arrowLeft(18)} ${escapeHtml(t.editInputs)}</button>
      <button type="button" class="btn btn-primary" id="s3-home">${ICONS.home(18)} ${escapeHtml(t.navHome)}</button>
    </div>
  `;

  container.querySelectorAll('[data-step-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-step-nav');
      if (target === 'step1') actions.navigate('step1');
      if (target === 'step2') actions.navigate('step2');
    });
  });

  container.querySelector('#s3-save-btn')?.addEventListener('click', () => actions.saveActiveCase());

  const triggerPdf = async (modeAction) => {
    showToast(t.generatingPdf, 2000);
    await exportCasePdf(record, lang, mode, modeAction);
  };
  container.querySelector('#s3-pdf-share')?.addEventListener('click', () => triggerPdf('share'));
  container.querySelector('#s3-pdf-download')?.addEventListener('click', () => triggerPdf('download'));
  container.querySelector('#s3-pdf-print')?.addEventListener('click', () => triggerPdf('print'));

  container.querySelector('#s3-edit')?.addEventListener('click', () => actions.navigate('step2'));
  container.querySelector('#s3-home')?.addEventListener('click', () => actions.navigate('home'));
}
