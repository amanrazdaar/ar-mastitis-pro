import { getTranslations } from '../i18n/index.js';
import { saveSettings } from '../db/storage.js';
import { escapeHtml, state } from './store.js';
import { ICONS } from '../utils/icons.js';

export function renderFirstLaunchModal(onComplete) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  let chosenLang = state.settings.language || 'en';
  let chosenMode = state.settings.mode || 'vet';
  let accepted = false;

  const paint = () => {
    const t = getTranslations(chosenLang);
    root.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="fl-title">
        <div class="modal-panel">
          <div style="text-align:center;margin-bottom:14px;">
            <img src="./public/logo.png" alt="AR Mastitis Pro Logo" style="width:74px;height:74px;margin:0 auto 8px;border-radius:16px;" />
            <h2 id="fl-title" style="color:var(--blue-900);">${escapeHtml(t.welcomeTitle)}</h2>
            <p class="small" style="margin-top:4px;">${escapeHtml(t.welcomeSubtitle)}</p>
          </div>

          <div class="field">
            <label>${ICONS.globe(16)} ${escapeHtml(t.selectLanguage)}</label>
            <div class="yn-row">
              <button type="button" class="yn-btn ${chosenLang === 'en' ? 'active' : ''}" data-fl-lang="en">English</button>
              <button type="button" class="yn-btn ${chosenLang === 'hi' ? 'active' : ''}" data-fl-lang="hi">हिन्दी</button>
            </div>
          </div>

          <div class="field">
            <label>${escapeHtml(t.selectMode)}</label>
            <div class="choice-grid cols-1">
              <button type="button" class="choice-tile ${chosenMode === 'vet' ? 'selected' : ''}" data-fl-mode="vet" style="flex-direction:column;align-items:flex-start;gap:4px;">
                <span style="display:flex;align-items:center;gap:8px;font-weight:800;">
                  <span class="check-box">${chosenMode === 'vet' ? ICONS.check(14) : ''}</span>
                  ${ICONS.stethoscope(18)} ${escapeHtml(t.vetMode)}
                </span>
                <span class="small" style="font-weight:500;">${escapeHtml(t.vetModeDesc)}</span>
              </button>
              <button type="button" class="choice-tile ${chosenMode === 'farmer' ? 'selected' : ''}" data-fl-mode="farmer" style="flex-direction:column;align-items:flex-start;gap:4px;">
                <span style="display:flex;align-items:center;gap:8px;font-weight:800;">
                  <span class="check-box">${chosenMode === 'farmer' ? ICONS.check(14) : ''}</span>
                  ${ICONS.shield(18)} ${escapeHtml(t.farmerMode)}
                </span>
                <span class="small" style="font-weight:500;">${escapeHtml(t.farmerModeDesc)}</span>
              </button>
            </div>
          </div>

          <div class="disclaimer-box" style="margin-bottom:12px;max-height:170px;overflow-y:auto;">
            <strong style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
              ${ICONS.alert(16)} ${escapeHtml(t.disclaimerTitle)}
            </strong>
            <p style="margin:0 0 4px;">${escapeHtml(t.disclaimerIntro)}</p>
            <ol>${t.disclaimerPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ol>
          </div>

          <button type="button" class="choice-tile ${accepted ? 'selected' : ''}" id="fl-accept-check" style="margin-bottom:12px;">
            <span class="check-box">${accepted ? ICONS.check(14) : ''}</span>
            <span style="font-size:0.84rem;">${escapeHtml(t.disclaimerCheckLabel)}</span>
          </button>

          <button type="button" class="btn btn-teal btn-block" id="fl-continue" ${accepted ? '' : 'disabled'}>
            ${escapeHtml(t.acceptDisclaimerBtn)} ${ICONS.arrowRight(18)}
          </button>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-fl-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenLang = btn.getAttribute('data-fl-lang');
        paint();
      });
    });

    root.querySelectorAll('[data-fl-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenMode = btn.getAttribute('data-fl-mode');
        paint();
      });
    });

    root.querySelector('#fl-accept-check')?.addEventListener('click', () => {
      accepted = !accepted;
      paint();
    });

    root.querySelector('#fl-continue')?.addEventListener('click', async () => {
      if (!accepted) return;
      state.settings = {
        ...state.settings,
        language: chosenLang,
        mode: chosenMode,
        accessModeLocked: true,
        disclaimerAccepted: true,
        disclaimerAcceptedAt: new Date().toISOString(),
        onboardingComplete: true,
      };
      await saveSettings(state.settings);
      root.innerHTML = '';
      onComplete();
    });
  };

  paint();
}

export function renderConfirmModal({ title, body, confirmLabel, cancelLabel, onConfirm }) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true">
      <div class="modal-panel" style="max-width:400px;">
        <h3 style="margin-bottom:8px;">${escapeHtml(title)}</h3>
        <p class="muted" style="margin-bottom:16px;">${escapeHtml(body)}</p>
        <div class="btn-row">
          <button type="button" class="btn btn-outline" id="cm-cancel">${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn btn-danger" id="cm-confirm">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    </div>
  `;
  root.querySelector('#cm-cancel')?.addEventListener('click', () => {
    root.innerHTML = '';
  });
  root.querySelector('#cm-confirm')?.addEventListener('click', async () => {
    root.innerHTML = '';
    await onConfirm();
  });
}
