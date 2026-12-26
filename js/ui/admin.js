import {
  applyDatabaseUpdatePackage,
  deleteEvidencePrevalence,
  deleteEvidenceSensitivity,
  deleteEvidenceStudy,
  downloadJsonFile,
  exportDatabaseUpdatePackage,
  listDbHistory,
  resetMedicinesMasterToDefault,
  resetRegulatoryRulesToDefault,
  rollbackToHistorySnapshot,
  saveClinicalRuleConfig,
  saveEvidencePrevalence,
  saveEvidenceSensitivity,
  saveEvidenceStudy,
  saveMedicinesMaster,
  saveRegulatoryRules,
  saveSettings,
  verifyUpdatePackage,
} from '../db/storage.js';
import { getAllMedicines } from '../data/medicines.js';
import { recheckDatabaseCompliance } from '../data/regulations.js';
import { getTranslations } from '../i18n/index.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, showToast, state } from './store.js';

/**
 * Private AR Admin Panel — accessed discreetly from About, NOT shown in normal Settings.
 * NO hardcoded passwords and NO embedded private signing keys.
 */
export function renderAdminPanel(container, actions) {
  let tab = 'medicines'; // medicines | regulations | evidence | rules | updates
  let editingMedIdx = -1;
  let historyList = [];
  let pendingPackage = null;
  let pendingVerifyResult = null;

  const loadHist = async () => {
    historyList = await listDbHistory();
  };

  const paint = async () => {
    const t = getTranslations(state.settings.language);
    if (tab === 'updates') await loadHist();
    const meds = getAllMedicines();
    const audit = recheckDatabaseCompliance(meds, state.regulatoryRules);

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h2>${escapeHtml(t.adminPanelTitle)}</h2>
            <p class="small">${escapeHtml(t.adminPanelSubtitle)}</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="adm-exit">${ICONS.arrowLeft(14)} ${escapeHtml(t.back)}</button>
        </div>
        <div class="alert alert-warn" style="font-size:0.78rem;padding:8px 10px;">
          ${ICONS.shield(16)}
          <span>${escapeHtml(t.adminSecurityNotice)}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          ${[
            ['medicines', t.adminTabMedicines],
            ['regulations', t.adminTabRegulations],
            ['evidence', t.adminTabEvidence],
            ['rules', t.adminTabRules],
            ['updates', t.adminTabUpdates],
          ]
            .map(
              ([id, lbl]) => `<button type="button" class="btn ${tab === id ? 'btn-primary' : 'btn-outline'} btn-sm" data-adm-tab="${id}">${escapeHtml(lbl)}</button>`
            )
            .join('')}
        </div>
      </div>

      <div id="adm-body"></div>
    `;

    const body = container.querySelector('#adm-body');

    if (tab === 'medicines') {
      const mEdit = editingMedIdx >= 0 ? meds[editingMedIdx] : null;
      body.innerHTML = `
        <div class="card">
          <div class="badge-row" style="margin-bottom:8px;">
            <span class="badge badge-teal">Eligible: ${audit.eligibleCount}</span>
            <span class="badge badge-amber">Unverified: ${audit.unverifiedCount}</span>
            <span class="badge badge-emergency">Prohibited: ${audit.restrictedCount}</span>
          </div>
          <div class="btn-row" style="margin-bottom:10px;">
            <button type="button" class="btn btn-primary btn-sm" id="adm-new-med">${ICONS.plus(14)} ${escapeHtml(t.addMedicineBtn)}</button>
            <button type="button" class="btn btn-outline btn-sm" id="adm-reset-meds">${escapeHtml(t.resetDefaultsBtn)}</button>
          </div>

          ${
            mEdit
              ? `<div class="sub-card" style="border:2px solid var(--teal-500);">
                   <h3 style="margin-bottom:8px;">Edit: ${escapeHtml(mEdit.nameEn || mEdit.id)}</h3>
                   <div class="grid-2">
                     <div class="field"><label class="small">Brand</label><input id="em-brand" class="input" value="${escapeHtml(mEdit.brand || mEdit.nameEn || '')}" /></div>
                     <div class="field"><label class="small">Display Name (EN)</label><input id="em-name" class="input" value="${escapeHtml(mEdit.nameEn || '')}" /></div>
                   </div>
                   <div class="field"><label class="small">Active Ingredients (comma-separated)</label><input id="em-actives" class="input" value="${escapeHtml((mEdit.activeIngredients || []).join(', '))}" /></div>
                   <div class="grid-2">
                     <div class="field"><label class="small">Strength</label><input id="em-strength" class="input" value="${escapeHtml(mEdit.strength || '')}" /></div>
                     <div class="field"><label class="small">Formulation</label><input id="em-form" class="input" value="${escapeHtml(mEdit.formulation || '')}" /></div>
                   </div>
                   <div class="grid-2">
                     <div class="field"><label class="small">Legal Eligibility</label>
                       <select id="em-legal" class="select">
                         ${['eligible_vet_rx', 'not_verified', 'prohibited', 'non_antibiotic_supportive']
                           .map((x) => `<option value="${x}" ${mEdit.legalEligibility === x ? 'selected' : ''}>${x}</option>`)
                           .join('')}
                       </select>
                     </div>
                     <div class="field"><label class="small">Verification Status</label>
                       <select id="em-ver" class="select">
                         ${['VERIFIED', 'GENERIC_VERIFIED_LABEL_PENDING', 'UNVERIFIED']
                           .map((x) => `<option value="${x}" ${mEdit.verificationStatus === x ? 'selected' : ''}>${x}</option>`)
                           .join('')}
                       </select>
                     </div>
                   </div>
                   <div class="grid-2">
                     <div class="field"><label class="small">Milk Withdrawal (blank if unverified)</label><input id="em-milk-wd" class="input" value="${escapeHtml(mEdit.milkWithdrawalPeriod || mEdit.verifiedMilkWithdrawal || '')}" /></div>
                     <div class="field"><label class="small">Meat Withdrawal (blank if unverified)</label><input id="em-meat-wd" class="input" value="${escapeHtml(mEdit.meatWithdrawalPeriod || mEdit.verifiedMeatWithdrawal || '')}" /></div>
                   </div>
                   <div class="grid-2">
                     <div class="field"><label class="small">Verification Source</label><input id="em-src" class="input" value="${escapeHtml(mEdit.verificationSource || '')}" /></div>
                     <div class="field"><label class="small">Last Verified Date</label><input id="em-date" class="input" type="date" value="${escapeHtml(mEdit.lastVerifiedDate || '')}" /></div>
                   </div>
                   <div class="field"><label class="small">Active Status</label>
                     <select id="em-active" class="select">
                       <option value="true" ${mEdit.active !== false ? 'selected' : ''}>Active</option>
                       <option value="false" ${mEdit.active === false ? 'selected' : ''}>Inactive</option>
                     </select>
                   </div>
                   <div class="btn-row">
                     <button type="button" class="btn btn-teal btn-sm" id="em-save">Save Medicine</button>
                     <button type="button" class="btn btn-outline btn-sm" id="em-cancel">Cancel</button>
                   </div>
                 </div>`
              : ''
          }

          <div style="max-height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
            ${meds
              .map((m, i) => {
                const status = audit.detailsById[m.id]?.status || 'eligible';
                const badgeCls = status === 'prohibited' ? 'badge-emergency' : status === 'not_verified' ? 'badge-amber' : 'badge-teal';
                return `<div class="sub-card" style="padding:8px 10px;margin:0;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="min-width:0;">
                    <strong style="font-size:0.86rem;">${escapeHtml(m.nameEn)}</strong>
                    <div class="small">${escapeHtml((m.activeIngredients || []).join(' + ') || 'Unverified composition')}</div>
                    <div class="badge-row" style="margin-top:3px;">
                      <span class="badge ${badgeCls}" style="font-size:0.68rem;">${escapeHtml(status)}</span>
                      ${m.active === false ? `<span class="badge badge-blue" style="font-size:0.68rem;">inactive</span>` : ''}
                    </div>
                  </div>
                  <button type="button" class="btn btn-outline btn-sm" data-adm-edit-med="${i}">Edit</button>
                </div>`;
              })
              .join('')}
          </div>
        </div>
      `;

      body.querySelectorAll('[data-adm-edit-med]').forEach((btn) => {
        btn.addEventListener('click', () => {
          editingMedIdx = Number(btn.getAttribute('data-adm-edit-med'));
          paint();
        });
      });
      body.querySelector('#adm-new-med')?.addEventListener('click', async () => {
        const next = [
          ...meds,
          {
            id: `med_custom_${Date.now()}`,
            brand: 'New Product',
            nameEn: 'New Product',
            nameHi: 'नया उत्पाद',
            activeIngredients: [],
            genericIngredients: [],
            categories: ['injectable_antibiotics'],
            isAntibiotic: true,
            routes: ['injectable'],
            speciesEligibility: ['cow', 'buffalo'],
            spectrum: { gramPositive: false, gramNegative: false, coliforms: false, mycoplasma: false, fungal: false, notesEn: '', notesHi: '' },
            regulatoryStatus: 'allowed_with_vet_rx',
            legalEligibility: 'not_verified',
            verificationStatus: 'UNVERIFIED',
            active: true,
          },
        ];
        await saveMedicinesMaster(next, 'Added draft medicine record');
        editingMedIdx = next.length - 1;
        await actions.refreshData();
        paint();
      });
      body.querySelector('#adm-reset-meds')?.addEventListener('click', async () => {
        await resetMedicinesMasterToDefault();
        editingMedIdx = -1;
        await actions.refreshData();
        showToast('Medicines reset to built-in defaults.');
        paint();
      });
      body.querySelector('#em-cancel')?.addEventListener('click', () => { editingMedIdx = -1; paint(); });
      body.querySelector('#em-save')?.addEventListener('click', async () => {
        const copy = meds.map((x) => ({ ...x }));
        const item = copy[editingMedIdx];
        if (!item) return;
        const actives = body.querySelector('#em-actives').value.split(',').map((s) => s.trim()).filter(Boolean);
        item.brand = body.querySelector('#em-brand').value.trim();
        item.nameEn = body.querySelector('#em-name').value.trim();
        item.activeIngredients = actives;
        item.genericIngredients = actives;
        item.strength = body.querySelector('#em-strength').value.trim() || null;
        item.formulation = body.querySelector('#em-form').value.trim() || null;
        item.legalEligibility = body.querySelector('#em-legal').value;
        item.regulatoryStatus = item.legalEligibility === 'prohibited' ? 'prohibited_other_india' : 'allowed_with_vet_rx';
        item.verificationStatus = body.querySelector('#em-ver').value;
        const milkWd = body.querySelector('#em-milk-wd').value.trim() || null;
        const meatWd = body.querySelector('#em-meat-wd').value.trim() || null;
        item.milkWithdrawalPeriod = milkWd;
        item.verifiedMilkWithdrawal = milkWd;
        item.meatWithdrawalPeriod = meatWd;
        item.verifiedMeatWithdrawal = meatWd;
        item.verificationSource = body.querySelector('#em-src').value.trim() || null;
        item.lastVerifiedDate = body.querySelector('#em-date').value || null;
        item.active = body.querySelector('#em-active').value === 'true';

        await saveMedicinesMaster(copy, `Updated medicine ${item.nameEn}`);
        editingMedIdx = -1;
        await actions.refreshData();
        showToast('Medicine updated & compliance rechecked.');
        paint();
      });
    } else if (tab === 'regulations') {
      body.innerHTML = `
        <div class="card">
          <p class="small" style="margin-bottom:8px;">Effective-dated regulatory eligibility rules checked against active ingredients, brand, species, and route.</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
            ${state.regulatoryRules
              .map(
                (r, idx) => `<div class="sub-card" style="padding:8px 10px;margin:0;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <strong style="font-size:0.86rem;">${escapeHtml(r.substanceOrClass)}</strong>
                      <div class="small">${escapeHtml(r.orderReference)} · Effective: ${escapeHtml(r.effectiveDate)}</div>
                      <div class="small">${escapeHtml((r.matchKeywords || []).slice(0, 6).join(', '))}</div>
                    </div>
                    <button type="button" class="btn ${r.active ? 'btn-teal' : 'btn-outline'} btn-sm" data-adm-rule-tog="${idx}">
                      ${r.active ? 'Active' : 'Off'}
                    </button>
                  </div>
                </div>`
              )
              .join('')}
          </div>
          <div class="sub-card">
            <h3 style="margin-bottom:6px;">Add Regulatory Rule</h3>
            <div class="field"><label class="small">Substance / Class</label><input id="nr-sub" class="input" /></div>
            <div class="grid-2">
              <div class="field"><label class="small">Order Reference</label><input id="nr-ref" class="input" /></div>
              <div class="field"><label class="small">Effective Date</label><input id="nr-date" class="input" type="date" /></div>
            </div>
            <div class="field"><label class="small">Match Keywords (comma-separated active ingredients)</label><input id="nr-kw" class="input" /></div>
            <div class="btn-row">
              <button type="button" class="btn btn-primary btn-sm" id="nr-add">Add Rule</button>
              <button type="button" class="btn btn-outline btn-sm" id="nr-reset">${escapeHtml(t.resetDefaultsBtn)}</button>
            </div>
          </div>
        </div>
      `;

      body.querySelectorAll('[data-adm-rule-tog]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const idx = Number(btn.getAttribute('data-adm-rule-tog'));
          state.regulatoryRules[idx].active = !state.regulatoryRules[idx].active;
          await saveRegulatoryRules(state.regulatoryRules);
          showToast('Regulatory rule toggled.');
          paint();
        });
      });
      body.querySelector('#nr-add')?.addEventListener('click', async () => {
        const sub = body.querySelector('#nr-sub').value.trim();
        const ref = body.querySelector('#nr-ref').value.trim() || 'AR Admin Rule';
        const kw = body.querySelector('#nr-kw').value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        if (!sub || kw.length === 0) {
          showToast('Enter substance and at least one keyword.');
          return;
        }
        state.regulatoryRules.push({
          id: `custom_rule_${Date.now()}`,
          orderReference: ref,
          effectiveDate: body.querySelector('#nr-date').value || new Date().toISOString().slice(0, 10),
          scope: 'milch_animals_prohibited',
          substanceOrClass: sub,
          matchMedicineIds: [],
          matchKeywords: kw,
          descriptionEn: `Restricted by ${ref}`,
          descriptionHi: `${ref} द्वारा प्रतिबंधित`,
          active: true,
          editable: true,
        });
        await saveRegulatoryRules(state.regulatoryRules);
        showToast('Regulatory rule added.');
        paint();
      });
      body.querySelector('#nr-reset')?.addEventListener('click', async () => {
        state.regulatoryRules = await resetRegulatoryRulesToDefault();
        showToast('Regulatory rules reset.');
        paint();
      });
    } else if (tab === 'evidence') {
      const ev = state.evidenceDb;
      body.innerHTML = `
        <div class="card">
          <h3>Study Register (${ev.studies.length})</h3>
          <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin:8px 0;">
            ${ev.studies
              .map(
                (s) => `<div class="sub-card" style="padding:8px;margin:0;">
                  <div style="display:flex;justify-content:space-between;gap:6px;">
                    <div>
                      <strong style="font-size:0.84rem;">${escapeHtml(s.studyId)}</strong>
                      <span class="badge badge-blue" style="font-size:0.66rem;">${escapeHtml(s.state)}</span>
                      <span class="badge badge-teal" style="font-size:0.66rem;">Grade ${escapeHtml(s.evidenceGrade || 'D')}</span>
                      <span class="badge badge-amber" style="font-size:0.66rem;">${escapeHtml(s.verificationStatus)}</span>
                      <div class="small">${escapeHtml(s.title)}</div>
                    </div>
                    <button type="button" class="btn btn-danger btn-sm" style="padding:4px 8px;height:fit-content;" data-del-study="${escapeHtml(s.studyId)}">${ICONS.trash(13)}</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>
          <div class="sub-card">
            <h4 style="margin:0 0 6px;">Add Study</h4>
            <div class="grid-2">
              <div class="field"><label class="small">Study ID</label><input id="ns-id" class="input" placeholder="PB-2026-..." /></div>
              <div class="field"><label class="small">State</label><select id="ns-state" class="select"><option>Haryana</option><option>Punjab</option></select></div>
            </div>
            <div class="field"><label class="small">Title</label><input id="ns-title" class="input" /></div>
            <div class="grid-2">
              <div class="field"><label class="small">Evidence Grade</label><select id="ns-grade" class="select"><option>A</option><option>B</option><option>C</option><option selected>D</option></select></div>
              <div class="field"><label class="small">Verification Status</label><select id="ns-ver" class="select"><option>VERIFIED</option><option>PARTIAL_ABSTRACT</option><option selected>UNVERIFIED</option></select></div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="ns-save">Add Study</button>
          </div>

          <h3 style="margin-top:12px;">Prevalence Rows (${ev.prevalence.length}) · Sensitivity Rows (${ev.sensitivity.length})</h3>
          <div class="grid-2" style="margin-top:6px;">
            <div class="sub-card">
              <h4 style="margin:0 0 6px;">Add Prevalence</h4>
              <input id="np-study" class="input" placeholder="Study ID" style="margin-bottom:6px;" />
              <select id="np-state" class="select" style="margin-bottom:6px;"><option>Haryana</option><option>Punjab</option></select>
              <input id="np-path" class="input" placeholder="Pathogen" style="margin-bottom:6px;" />
              <input id="np-pct" class="input" type="number" step="0.01" placeholder="%" style="margin-bottom:6px;" />
              <button type="button" class="btn btn-outline btn-sm" id="np-save">Save Prevalence</button>
            </div>
            <div class="sub-card">
              <h4 style="margin:0 0 6px;">Add Sensitivity</h4>
              <input id="na-study" class="input" placeholder="Study ID" style="margin-bottom:6px;" />
              <select id="na-state" class="select" style="margin-bottom:6px;"><option>Haryana</option><option>Punjab</option></select>
              <input id="na-drug" class="input" placeholder="Generic antibiotic" style="margin-bottom:6px;" />
              <input id="na-spct" class="input" type="number" step="0.01" placeholder="Sensitive %" style="margin-bottom:6px;" />
              <button type="button" class="btn btn-outline btn-sm" id="na-save">Save Sensitivity</button>
            </div>
          </div>
          <div style="margin-top:8px;max-height:140px;overflow-y:auto;">
            ${ev.sensitivity
              .map(
                (r) => `<div class="small" style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--border);">
                  <span>${escapeHtml(r.state)} · ${escapeHtml(r.species)} · ${escapeHtml(r.antibioticGeneric)} (S:${r.sensitivePct ?? '—'}% / R:${r.resistantPct ?? '—'}%)</span>
                  <button type="button" data-del-sens="${escapeHtml(r.id)}" style="background:none;border:none;color:var(--sev-em-fg);cursor:pointer;">✕</button>
                </div>`
              )
              .join('')}
          </div>
          <div style="margin-top:6px;max-height:120px;overflow-y:auto;">
            ${ev.prevalence
              .map(
                (p) => `<div class="small" style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--border);">
                  <span>${escapeHtml(p.state)} · ${escapeHtml(p.species)} · ${escapeHtml(p.pathogen)} (${p.percentage ?? '—'}%)</span>
                  <button type="button" data-del-prev="${escapeHtml(p.id)}" style="background:none;border:none;color:var(--sev-em-fg);cursor:pointer;">✕</button>
                </div>`
              )
              .join('')}
          </div>
        </div>
      `;

      body.querySelectorAll('[data-del-study]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await deleteEvidenceStudy(btn.getAttribute('data-del-study'));
          await actions.refreshData();
          paint();
        });
      });
      body.querySelectorAll('[data-del-prev]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await deleteEvidencePrevalence(btn.getAttribute('data-del-prev'));
          await actions.refreshData();
          paint();
        });
      });
      body.querySelectorAll('[data-del-sens]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await deleteEvidenceSensitivity(btn.getAttribute('data-del-sens'));
          await actions.refreshData();
          paint();
        });
      });
      body.querySelector('#ns-save')?.addEventListener('click', async () => {
        const studyId = body.querySelector('#ns-id').value.trim();
        const title = body.querySelector('#ns-title').value.trim();
        if (!studyId || !title) { showToast('Study ID and title required.'); return; }
        await saveEvidenceStudy({
          studyId,
          title,
          state: body.querySelector('#ns-state').value,
          species: 'both',
          evidenceGrade: body.querySelector('#ns-grade').value,
          verificationStatus: body.querySelector('#ns-ver').value,
        });
        await actions.refreshData();
        showToast('Study saved.');
        paint();
      });
      body.querySelector('#np-save')?.addEventListener('click', async () => {
        const pathogen = body.querySelector('#np-path').value.trim();
        if (!pathogen) return;
        await saveEvidencePrevalence({
          id: `prev_${Date.now()}`,
          studyId: body.querySelector('#np-study').value.trim() || 'MANUAL',
          state: body.querySelector('#np-state').value,
          species: 'both',
          pathogen,
          percentage: body.querySelector('#np-pct').value ? Number(body.querySelector('#np-pct').value) : null,
        });
        await actions.refreshData();
        showToast('Prevalence saved.');
        paint();
      });
      body.querySelector('#na-save')?.addEventListener('click', async () => {
        const drug = body.querySelector('#na-drug').value.trim();
        if (!drug) return;
        await saveEvidenceSensitivity({
          id: `sens_${Date.now()}`,
          studyId: body.querySelector('#na-study').value.trim() || 'MANUAL',
          state: body.querySelector('#na-state').value,
          species: 'both',
          antibioticGeneric: drug,
          sensitivePct: body.querySelector('#na-spct').value ? Number(body.querySelector('#na-spct').value) : null,
          intermediatePct: null,
          resistantPct: null,
        });
        await actions.refreshData();
        showToast('Sensitivity saved.');
        paint();
      });
    } else if (tab === 'rules') {
      const cfg = state.clinicalRuleConfig;
      body.innerHTML = `
        <div class="card">
          <h3>Clinical Scoring Weights (Provisional — NOT Clinically Validated)</h3>
          <div class="field" style="margin-top:8px;">
            <label class="small">Rule Config Version</label>
            <input id="cr-ver" class="input" value="${escapeHtml(cfg.version || '1.0.0-provisional')}" />
          </div>
          <div class="grid-2">
            ${Object.entries(cfg.weights || {})
              .map(
                ([k, v]) => `<div class="field">
                  <label class="small">${escapeHtml(k)}</label>
                  <input class="input" type="number" step="1" min="0" max="10" data-cr-key="${escapeHtml(k)}" value="${escapeHtml(v)}" />
                </div>`
              )
              .join('')}
          </div>
          <button type="button" class="btn btn-teal btn-sm" id="cr-save">Save Clinical Rule Config</button>
        </div>
      `;
      body.querySelector('#cr-save')?.addEventListener('click', async () => {
        const weights = {};
        body.querySelectorAll('[data-cr-key]').forEach((inp) => {
          weights[inp.getAttribute('data-cr-key')] = Number(inp.value) || 0;
        });
        const updated = await saveClinicalRuleConfig({
          version: body.querySelector('#cr-ver').value.trim() || '1.0.0-provisional',
          weights,
        });
        state.clinicalRuleConfig = updated;
        showToast('Clinical scoring weights saved.');
        paint();
      });
    } else if (tab === 'updates') {
      body.innerHTML = `
        <div class="card">
          <h3>AR Configuration</h3>
          <div class="field" style="margin-top:6px;">
            <label class="small">AR Business WhatsApp Number (with country code, e.g. 9198XXXXXXXX)</label>
            <input id="adm-wa" class="input" type="tel" value="${escapeHtml(state.settings.arWhatsAppNumber || '')}" />
          </div>
          <div class="field">
            <label class="small">Optional ECDSA P-256 Public Verification Key (JWK JSON)</label>
            <textarea id="adm-pubkey" class="textarea" style="min-height:68px;font-family:monospace;font-size:0.74rem;" placeholder='{"kty":"EC","crv":"P-256",...}'>${escapeHtml(state.settings.updatePublicKeyJwk ? JSON.stringify(state.settings.updatePublicKeyJwk) : '')}</textarea>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="adm-save-cfg">Save AR Config</button>
        </div>

        <div class="card">
          <h3>Database Version & Update Packages</h3>
          <div class="badge-row" style="margin-bottom:8px;">
            <span class="badge badge-blue">Medicine DB: ${escapeHtml(state.settings.medicineDbVersion || '1.0.0')}</span>
            <span class="badge badge-teal">Evidence DB: ${escapeHtml(state.settings.evidenceDbVersion || '1.0.0')}</span>
            <span class="badge badge-blue">Rules: ${escapeHtml(state.settings.clinicalRulesVersion || '1.0.0')}</span>
          </div>
          <p class="small" style="margin-bottom:8px;">
            Export generates a SHA-256 integrity-hashed JSON update package. To cryptographically sign it, run an offline ECDSA P-256 signing step outside this public app using your private key. Animal records are NEVER overwritten during import or rollback.
          </p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary btn-sm" id="adm-exp-pkg">${ICONS.download(14)} Export Update Package</button>
            <button type="button" class="btn btn-outline btn-sm" id="adm-imp-trigger">${ICONS.plus(14)} Verify & Import Package</button>
            <input id="adm-imp-file" type="file" accept="application/json,.json" style="display:none;" />
          </div>
          ${
            pendingVerifyResult
              ? `<div class="sub-card" style="margin-top:10px;border:2px solid ${pendingVerifyResult.valid ? 'var(--teal-500)' : 'var(--sev-em-border)'};">
                   <strong>Package Check: ${pendingVerifyResult.valid ? 'INTEGRITY PASSED' : 'FAILED'}</strong>
                   <div class="small">Version: ${escapeHtml(pendingVerifyResult.version || '—')} · Signature: ${escapeHtml(pendingVerifyResult.signatureStatus || pendingVerifyResult.reason || '—')}</div>
                   ${
                     pendingVerifyResult.valid
                       ? `<div class="small">Meds: ${pendingVerifyResult.summary.medicines} · Rules: ${pendingVerifyResult.summary.regulatoryRules} · Studies: ${pendingVerifyResult.summary.studies}</div>
                          <button type="button" class="btn btn-teal btn-sm" style="margin-top:8px;" id="adm-confirm-pkg">Confirm Install (keeps animal records)</button>`
                       : `<div class="small" style="color:var(--sev-em-fg);">${escapeHtml(pendingVerifyResult.reason || '')}</div>`
                   }
                 </div>`
              : ''
          }
        </div>

        <div class="card">
          <h3>Change History & Rollback (${historyList.length})</h3>
          ${
            historyList.length === 0
              ? `<p class="small">No changes logged yet.</p>`
              : `<div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
                   ${historyList
                     .map(
                       (h) => `<div class="sub-card" style="padding:8px;margin:0;display:flex;justify-content:space-between;align-items:center;gap:6px;">
                         <div>
                           <strong style="font-size:0.8rem;">${escapeHtml(h.action)}</strong>
                           <div class="small">${escapeHtml(h.summary)}</div>
                           <div class="small">${escapeHtml(new Date(h.createdAt).toLocaleString())}</div>
                         </div>
                         ${h.snapshot ? `<button type="button" class="btn btn-outline btn-sm" data-adm-rollback="${escapeHtml(h.id)}">Rollback</button>` : ''}
                       </div>`
                     )
                     .join('')}
                 </div>`
          }
        </div>
      `;

      body.querySelector('#adm-save-cfg')?.addEventListener('click', async () => {
        const wa = body.querySelector('#adm-wa').value.trim();
        const pkRaw = body.querySelector('#adm-pubkey').value.trim();
        let pk = null;
        if (pkRaw) {
          try { pk = JSON.parse(pkRaw); } catch { showToast('Invalid JWK JSON.'); return; }
        }
        state.settings = { ...state.settings, arWhatsAppNumber: wa, updatePublicKeyJwk: pk };
        await saveSettings(state.settings);
        showToast('AR configuration saved.');
      });

      body.querySelector('#adm-exp-pkg')?.addEventListener('click', async () => {
        const pkg = await exportDatabaseUpdatePackage('Prepared in AR Mastitis Pro Admin Panel');
        downloadJsonFile(pkg, `AR-Mastitis-Pro-DB-Update-${pkg.payload.version}.json`);
        showToast('Update package exported (SHA-256 attached; unsigned).');
      });

      body.querySelector('#adm-imp-trigger')?.addEventListener('click', () => {
        const inp = body.querySelector('#adm-imp-file');
        if (inp) { inp.value = ''; inp.click(); }
      });

      body.querySelector('#adm-imp-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          pendingPackage = JSON.parse(await file.text());
          pendingVerifyResult = await verifyUpdatePackage(pendingPackage, state.settings.updatePublicKeyJwk || null);
          paint();
        } catch {
          showToast('Invalid package JSON file.');
        }
      });

      body.querySelector('#adm-confirm-pkg')?.addEventListener('click', async () => {
        if (!pendingPackage) return;
        try {
          await applyDatabaseUpdatePackage(pendingPackage, { publicKeyJwk: state.settings.updatePublicKeyJwk || null });
          pendingPackage = null;
          pendingVerifyResult = null;
          await actions.refreshData();
          showToast('Update package applied — animal records preserved.');
          paint();
        } catch (err) {
          showToast(err?.message || 'Package install failed.');
        }
      });

      body.querySelectorAll('[data-adm-rollback]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await rollbackToHistorySnapshot(btn.getAttribute('data-adm-rollback'));
          await actions.refreshData();
          showToast('Rolled back DB snapshot — animal records untouched.');
          paint();
        });
      });
    }

    container.querySelector('#adm-exit')?.addEventListener('click', () => actions.navigate('about'));
    container.querySelectorAll('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.getAttribute('data-adm-tab');
        editingMedIdx = -1;
        paint();
      });
    });
  };

  paint();
}
