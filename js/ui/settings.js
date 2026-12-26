import { getTranslations } from '../i18n/index.js';
import {
  authorizedResetAccessMode,
  downloadJsonFile,
  exportLocalBackup,
  restoreLocalBackup,
  saveSettings,
} from '../db/storage.js';
import { buildWhatsAppRegistrationUrl } from '../utils/whatsapp.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, showToast, state } from './store.js';
import { renderConfirmModal } from './firstLaunch.js';

/**
 * Normal User Settings — STRICTLY limited to 4 sections per Master Spec Section 6:
 *   1. Language (English / हिन्दी)
 *   2. Access Mode information (locked per installation; change requires authorized reset)
 *   3. Backup & Restore Data
 *   4. Voluntary Registration & Share Data (manual WhatsApp send)
 *
 * NO regulatory rules editor, AR business WhatsApp config, DB admin, or evidence
 * management is exposed to ordinary users.
 */
export function renderSettingsView(container, actions) {
  const paint = () => {
    const lang = state.settings.language;
    const t = getTranslations(lang);
    const s = state.settings;
    const reg = s.registration || {
      name: '',
      role: s.mode === 'farmer' ? 'farmer' : 'vet',
      mobile: '',
      email: '',
      district: '',
      marketingConsent: false,
    };

    container.innerHTML = `
      <div class="card">
        <h2>${escapeHtml(t.settingsTitle)}</h2>
      </div>

      <!-- 1. Language -->
      <div class="card">
        <div class="card-title" style="margin-bottom:8px;">${ICONS.globe(18)} ${escapeHtml(t.languageSetting)}</div>
        <div class="yn-row">
          <button type="button" class="yn-btn ${s.language === 'en' ? 'active' : ''}" data-set-lang="en">English</button>
          <button type="button" class="yn-btn ${s.language === 'hi' ? 'active' : ''}" data-set-lang="hi">हिन्दी</button>
        </div>
      </div>

      <!-- 2. Access Mode Information (Locked per installation) -->
      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.shield(18)} ${escapeHtml(t.accessModeInfoTitle)}</div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
          <span class="badge badge-blue" style="font-size:0.86rem;padding:5px 12px;">
            ${escapeHtml(s.mode === 'farmer' ? t.farmerMode : t.vetMode)}
          </span>
          <span class="badge badge-teal">${escapeHtml(t.accessModeLockedBadge)}</span>
        </div>
        <p class="small" style="margin:0 0 10px;">${escapeHtml(t.accessModeLockedDesc)}</p>
        <button type="button" class="btn btn-outline btn-sm" id="set-request-mode-reset">
          ${escapeHtml(t.authorizedModeResetBtn)}
        </button>
      </div>

      <!-- 3. Backup & Restore Data -->
      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.database(18)} ${escapeHtml(t.backupTitle)}</div>
        <div class="alert alert-warn" style="font-size:0.8rem;padding:8px 10px;">
          ${ICONS.alert(16)}
          <span>${escapeHtml(t.backupWarning)}</span>
        </div>
        <p class="small" style="margin-bottom:10px;">
          ${escapeHtml(t.lastBackupLabel)}:
          <strong>${s.lastBackupAt ? escapeHtml(new Date(s.lastBackupAt).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN')) : escapeHtml(t.never)}</strong>
        </p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="set-export-backup">
            ${ICONS.download(15)} ${escapeHtml(t.exportBackupBtn)}
          </button>
          <button type="button" class="btn btn-outline btn-sm" id="set-restore-trigger">
            ${ICONS.plus(15)} ${escapeHtml(t.restoreBackupBtn)}
          </button>
          <input id="set-restore-input" type="file" accept="application/json,.json" style="display:none;" />
        </div>
      </div>

      <!-- 4. Voluntary Registration & Share Data -->
      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.messageCircle(18)} ${escapeHtml(t.registrationTitle)}</div>
        <p class="small" style="margin-bottom:10px;">${escapeHtml(t.registrationDesc)}</p>

        <div class="field">
          <label for="reg-name">${escapeHtml(t.regName)}</label>
          <input id="reg-name" class="input" type="text" value="${escapeHtml(reg.name)}" />
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="reg-role">${escapeHtml(t.regRole)}</label>
            <select id="reg-role" class="select">
              <option value="vet" ${reg.role === 'vet' ? 'selected' : ''}>${escapeHtml(t.vetMode)}</option>
              <option value="farmer" ${reg.role === 'farmer' ? 'selected' : ''}>${escapeHtml(t.farmerMode)}</option>
            </select>
          </div>
          <div class="field">
            <label for="reg-mobile">${escapeHtml(t.regMobile)}</label>
            <input id="reg-mobile" class="input" type="tel" inputmode="tel" value="${escapeHtml(reg.mobile)}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="reg-email">${escapeHtml(t.regEmail)}</label>
            <input id="reg-email" class="input" type="email" value="${escapeHtml(reg.email)}" />
          </div>
          <div class="field">
            <label for="reg-district">${escapeHtml(t.regDistrict)}</label>
            <input id="reg-district" class="input" type="text" value="${escapeHtml(reg.district)}" />
          </div>
        </div>

        <button type="button" class="choice-tile ${reg.marketingConsent ? 'selected' : ''}" id="reg-consent-btn" style="margin-bottom:10px;">
          <span class="check-box">${reg.marketingConsent ? ICONS.check(14) : ''}</span>
          <span style="font-size:0.84rem;">${escapeHtml(t.regMarketingConsent)}</span>
        </button>

        <button type="button" class="btn btn-teal btn-block" id="reg-share-wa">
          ${ICONS.messageCircle(18)} ${escapeHtml(t.shareMyDetailsBtn)}
        </button>
        <p class="small" style="margin-top:6px;">${escapeHtml(t.whatsappManualNotice)}</p>
        ${
          !s.arWhatsAppNumber
            ? `<div class="alert alert-info" style="font-size:0.78rem;padding:7px 9px;margin-top:6px;margin-bottom:0;">
                 ${ICONS.info(15)}
                 <span>${escapeHtml(t.whatsappNotConfiguredUserMsg)}</span>
               </div>`
            : ''
        }
      </div>
    `;

    // 1. Language
    container.querySelectorAll('[data-set-lang]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.settings.language = btn.getAttribute('data-set-lang');
        await saveSettings(state.settings);
        actions.rerenderShell();
        paint();
      });
    });

    // 2. Authorized access mode reset (NO unrestricted toggle!)
    container.querySelector('#set-request-mode-reset')?.addEventListener('click', () => {
      const targetMode = state.settings.mode === 'farmer' ? 'vet' : 'farmer';
      renderConfirmModal({
        title: t.authorizedModeResetTitle,
        body: t.authorizedModeResetBody.replace('{mode}', targetMode === 'farmer' ? t.farmerMode : t.vetMode),
        confirmLabel: t.confirmResetModeBtn,
        cancelLabel: t.cancel,
        onConfirm: async () => {
          state.settings = await authorizedResetAccessMode(targetMode);
          actions.rerenderShell();
          showToast(t.accessModeUpdatedToast);
          paint();
        },
      });
    });

    // 3. Backup & Restore
    container.querySelector('#set-export-backup')?.addEventListener('click', async () => {
      const payload = await exportLocalBackup();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJsonFile(payload, `AR-Mastitis-Pro-Backup-${stamp}.json`);
      state.settings = { ...state.settings, lastBackupAt: payload.exportedAt };
      showToast(t.backupExported);
      paint();
    });

    container.querySelector('#set-restore-trigger')?.addEventListener('click', () => {
      const inp = container.querySelector('#set-restore-input');
      if (inp) { inp.value = ''; inp.click(); }
    });

    container.querySelector('#set-restore-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const res = await restoreLocalBackup(data);
        await actions.refreshData();
        showToast(`${t.backupRestored}: ${res.animalsRestored} animals, ${res.casesRestored} cases`);
        paint();
      } catch {
        showToast(t.backupInvalid);
      }
      e.target.value = '';
    });

    // 4. Voluntary Registration
    const readReg = () => ({
      name: container.querySelector('#reg-name')?.value.trim() || '',
      role: container.querySelector('#reg-role')?.value || 'vet',
      mobile: container.querySelector('#reg-mobile')?.value.trim() || '',
      email: container.querySelector('#reg-email')?.value.trim() || '',
      district: container.querySelector('#reg-district')?.value.trim() || '',
      marketingConsent: Boolean(reg.marketingConsent),
    });

    container.querySelector('#reg-consent-btn')?.addEventListener('click', () => {
      const current = readReg();
      current.marketingConsent = !current.marketingConsent;
      state.settings.registration = current;
      paint();
    });

    container.querySelector('#reg-share-wa')?.addEventListener('click', async () => {
      const current = readReg();
      if (!current.name || !current.mobile) {
        showToast(t.regNameMobileRequired);
        return;
      }
      state.settings.registration = current;
      await saveSettings(state.settings);
      if (!state.settings.arWhatsAppNumber) {
        showToast(t.whatsappNotConfiguredUserMsg, 3500);
        return;
      }
      const url = buildWhatsAppRegistrationUrl(state.settings.arWhatsAppNumber, current);
      if (!url) {
        showToast(t.whatsappNotConfiguredUserMsg, 3500);
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  };

  paint();
}
