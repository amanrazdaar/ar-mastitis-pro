import { getTranslations } from '../i18n/index.js';
import {
  downloadJsonFile,
  exportLocalBackup,
  resetRegulatoryRulesToDefault,
  restoreLocalBackup,
  saveRegulatoryRules,
  saveSettings,
  validateBackupPayload,
} from '../db/storage.js';
import { buildWhatsAppRegistrationUrl } from '../utils/whatsapp.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, showToast, state } from './store.js';

export function renderSettingsView(container, actions) {
  const paint = () => {
    const lang = state.settings.language;
    const t = getTranslations(lang);
    const reg = state.settings.registration || {
      name: '',
      role: state.settings.mode,
      mobile: '',
      email: '',
      district: '',
      marketingConsent: false,
    };
    const lastBackupStr = state.settings.lastBackupAt
      ? new Date(state.settings.lastBackupAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN')
      : t.neverBackedUp;

    container.innerHTML = `
      <div class="card">
        <h2>${escapeHtml(t.settingsTitle)}</h2>
        <div class="field" style="margin-top:12px;">
          <label>${escapeHtml(t.switchLanguage)}</label>
          <div class="yn-row">
            <button type="button" class="yn-btn ${lang === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
            <button type="button" class="yn-btn ${lang === 'hi' ? 'active' : ''}" data-set-lang="hi">हिन्दी</button>
          </div>
        </div>
        <div class="field" style="margin-bottom:0;">
          <label>${escapeHtml(t.switchMode)}</label>
          <div class="yn-row">
            <button type="button" class="yn-btn ${state.settings.mode === 'vet' ? 'active' : ''}" data-set-mode="vet">${escapeHtml(t.modeVetShort)}</button>
            <button type="button" class="yn-btn ${state.settings.mode === 'farmer' ? 'active' : ''}" data-set-mode="farmer">${escapeHtml(t.modeFarmerShort)}</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.save(18)} ${escapeHtml(t.backupTitle)}</div>
        <p class="small" style="margin-bottom:8px;">${escapeHtml(t.backupDesc)}</p>
        <p class="small" style="margin-bottom:10px;"><strong>${escapeHtml(t.lastBackupLabel)}</strong> ${escapeHtml(lastBackupStr)}</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="bk-export">
            ${ICONS.download(16)} ${escapeHtml(t.exportBackupBtn)}
          </button>
          <label class="btn btn-outline btn-sm" style="cursor:pointer;">
            ${ICONS.upload(16)} ${escapeHtml(t.importBackupBtn)}
            <input type="file" accept="application/json,.json" class="sr-only" id="bk-import" />
          </label>
        </div>
        <div class="alert alert-warn" style="margin-top:10px;margin-bottom:0;font-size:0.79rem;">
          ${ICONS.alert(16)}
          <span>${escapeHtml(t.localStorageNoticeBody)}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.message(18)} ${escapeHtml(t.whatsappConfigTitle)}</div>
        <p class="small" style="margin-bottom:8px;">${escapeHtml(t.whatsappConfigHelper)}</p>
        <div style="display:flex;gap:8px;">
          <input id="set-wa-num" class="input" type="tel" inputmode="numeric" placeholder="91XXXXXXXXXX" value="${escapeHtml(state.settings.arWhatsAppNumber || '')}" />
          <button type="button" class="btn btn-primary btn-sm" id="set-wa-save" style="flex-shrink:0;">${escapeHtml(t.saveSettings)}</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:4px;">${ICONS.message(18)} ${escapeHtml(t.regTitle)}</div>
        <p class="small" style="margin-bottom:10px;">${escapeHtml(t.regSubtitle)}</p>
        <div class="field">
          <label for="reg-name">${escapeHtml(t.regName)}</label>
          <input id="reg-name" class="input" type="text" value="${escapeHtml(reg.name || '')}" />
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="reg-role">${escapeHtml(t.regRole)}</label>
            <select id="reg-role" class="select">
              <option value="vet" ${reg.role === 'vet' ? 'selected' : ''}>${escapeHtml(t.modeVetShort)}</option>
              <option value="farmer" ${reg.role === 'farmer' ? 'selected' : ''}>${escapeHtml(t.modeFarmerShort)}</option>
            </select>
          </div>
          <div class="field">
            <label for="reg-mobile">${escapeHtml(t.regMobile)}</label>
            <input id="reg-mobile" class="input" type="tel" inputmode="tel" value="${escapeHtml(reg.mobile || '')}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="reg-email">${escapeHtml(t.regEmail)}</label>
            <input id="reg-email" class="input" type="email" value="${escapeHtml(reg.email || '')}" />
          </div>
          <div class="field">
            <label for="reg-district">${escapeHtml(t.regDistrict)}</label>
            <input id="reg-district" class="input" type="text" placeholder="${escapeHtml(t.regDistrictPlaceholder)}" value="${escapeHtml(reg.district || '')}" />
          </div>
        </div>
        <button type="button" class="choice-tile ${reg.marketingConsent ? 'selected' : ''}" id="reg-consent-btn" style="margin-bottom:12px;">
          <span class="check-box">${reg.marketingConsent ? ICONS.check(14) : ''}</span>
          <span style="font-size:0.83rem;">${escapeHtml(t.regConsent)}</span>
        </button>
        <button type="button" class="btn btn-teal btn-block" id="reg-wa-btn">
          ${ICONS.message(18)} ${escapeHtml(t.shareWhatsAppBtn)}
        </button>
      </div>

      <div class="card">
        <div class="card-title-row">
          <div class="card-title">${ICONS.shield(18)} ${escapeHtml(t.regRulesTitle)}</div>
          <button type="button" class="btn btn-outline btn-sm" id="rules-reset-btn">${escapeHtml(t.resetDefaultRules)}</button>
        </div>
        <p class="small" style="margin-bottom:8px;">${escapeHtml(t.regRulesSubtitle)}</p>

        <div id="rules-list">
          ${state.regulatoryRules
            .map(
              (r, idx) => `
            <div class="switch-row">
              <div style="flex:1;">
                <div style="font-weight:700;font-size:0.86rem;color:var(--blue-900);">${escapeHtml(r.substanceOrClass)}</div>
                <div class="small">${escapeHtml(r.orderReference)}</div>
              </div>
              <button type="button" class="btn btn-sm ${r.active ? 'btn-teal' : 'btn-outline'}" data-toggle-rule="${idx}">
                ${r.active ? escapeHtml(t.ruleActive) : 'OFF'}
              </button>
            </div>`
            )
            .join('')}
        </div>

        <div class="sub-card" style="margin-top:10px;margin-bottom:0;">
          <div class="sub-card-head">${escapeHtml(t.addRuleBtn)}</div>
          <div class="field">
            <input id="new-rule-ref" class="input" type="text" placeholder="${escapeHtml(t.ruleOrderRef)}" />
          </div>
          <div class="field">
            <input id="new-rule-sub" class="input" type="text" placeholder="${escapeHtml(t.ruleSubstance)}" />
          </div>
          <div class="field">
            <input id="new-rule-kw" class="input" type="text" placeholder="${escapeHtml(t.ruleKeywords)}" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="add-rule-btn">${ICONS.plus(15)} ${escapeHtml(t.addRuleBtn)}</button>
        </div>
      </div>
    `;

    // Language & Mode
    container.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.language = btn.getAttribute('data-set-lang');
        await saveSettings(state.settings);
        actions.rerenderAll();
      });
    });
    container.querySelectorAll('[data-set-mode]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.mode = btn.getAttribute('data-set-mode');
        await saveSettings(state.settings);
        actions.rerenderAll();
      });
    });

    // Backup export / restore
    container.querySelector('#bk-export')?.addEventListener('click', async () => {
      const payload = await exportLocalBackup();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJsonFile(payload, `AR-Mastitis-Pro-Backup-${stamp}.json`);
      await actions.refreshData();
      showToast(t.backupSuccess);
      paint();
    });

    container.querySelector('#bk-import')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        if (!validateBackupPayload(json)) throw new Error('bad');
        await restoreLocalBackup(json);
        await actions.refreshData();
        showToast(t.restoreSuccess);
        actions.rerenderAll();
      } catch {
        showToast(t.restoreError, 3500);
      }
    });

    // WhatsApp number config
    container.querySelector('#set-wa-save')?.addEventListener('click', async () => {
      state.settings.arWhatsAppNumber = container.querySelector('#set-wa-num')?.value.trim() || '';
      await saveSettings(state.settings);
      showToast(t.settingsSaved);
    });

    // Voluntary registration fields
    let draftReg = { ...reg };
    const syncReg = () => {
      draftReg.name = container.querySelector('#reg-name')?.value || '';
      draftReg.role = container.querySelector('#reg-role')?.value || state.settings.mode;
      draftReg.mobile = container.querySelector('#reg-mobile')?.value || '';
      draftReg.email = container.querySelector('#reg-email')?.value || '';
      draftReg.district = container.querySelector('#reg-district')?.value || '';
    };
    container.querySelector('#reg-consent-btn')?.addEventListener('click', async () => {
      syncReg();
      draftReg.marketingConsent = !draftReg.marketingConsent;
      state.settings.registration = draftReg;
      await saveSettings(state.settings);
      paint();
    });
    container.querySelector('#reg-wa-btn')?.addEventListener('click', async () => {
      syncReg();
      state.settings.registration = { ...draftReg, preparedAt: new Date().toISOString() };
      await saveSettings(state.settings);
      const num = container.querySelector('#set-wa-num')?.value.trim() || state.settings.arWhatsAppNumber;
      const url = buildWhatsAppRegistrationUrl(num, draftReg);
      if (!url) {
        showToast(t.whatsappNotConfigured, 3500);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast(t.whatsappPreviewReady, 3500);
    });

    // Regulatory rules toggle / add / reset (recheck compliance immediately!)
    container.querySelectorAll('[data-toggle-rule]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.getAttribute('data-toggle-rule'));
        if (!state.regulatoryRules[idx]) return;
        state.regulatoryRules[idx].active = !state.regulatoryRules[idx].active;
        await saveRegulatoryRules(state.regulatoryRules);
        await actions.refreshData();
        paint();
      });
    });

    container.querySelector('#add-rule-btn')?.addEventListener('click', async () => {
      const ref = container.querySelector('#new-rule-ref')?.value.trim();
      const sub = container.querySelector('#new-rule-sub')?.value.trim();
      const kwRaw = container.querySelector('#new-rule-kw')?.value.trim();
      if (!sub || !kwRaw) return;
      const keywords = kwRaw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      state.regulatoryRules.push({
        id: `custom_rule_${Date.now()}`,
        orderReference: ref || 'Custom Local Amendment',
        effectiveDate: new Date().toISOString().slice(0, 10),
        scope: 'milch_animals_prohibited',
        substanceOrClass: sub,
        matchMedicineIds: [],
        matchKeywords: keywords,
        descriptionEn: `Restricted by custom regulatory rule: ${ref || sub}.`,
        descriptionHi: `कस्टम नियामक नियम द्वारा प्रतिबंधित: ${ref || sub}।`,
        sourceId: 'gazette_so_3224e',
        active: true,
        editable: true,
      });
      await saveRegulatoryRules(state.regulatoryRules);
      await actions.refreshData();
      showToast(t.settingsSaved);
      paint();
    });

    container.querySelector('#rules-reset-btn')?.addEventListener('click', async () => {
      state.regulatoryRules = await resetRegulatoryRulesToDefault();
      await actions.refreshData();
      showToast(t.settingsSaved);
      paint();
    });
  };

  paint();
}
