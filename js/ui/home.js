import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { getTranslations } from '../i18n/index.js';
import { ICONS } from '../utils/icons.js';
import { createEmptyDraft, escapeHtml, state } from './store.js';

export function renderHomeView(container, actions) {
  const lang = state.settings.language;
  const mode = state.settings.mode;
  const t = getTranslations(lang);

  const emergencyCount = state.cases.filter((c) => c.diagnosis?.isEmergency).length;
  const recent = state.cases.slice(0, 4);

  container.innerHTML = `
    <div class="hero-card">
      <div class="hero-top">
        <img src="./public/logo.png" alt="AR Mastitis Pro Logo" class="hero-logo" />
        <div>
          <span class="mode-badge">
            ${mode === 'vet' ? ICONS.stethoscope(14) : ICONS.shield(14)}
            ${escapeHtml(mode === 'vet' ? t.modeVetShort : t.modeFarmerShort)}
          </span>
          <h1>${escapeHtml(mode === 'vet' ? t.homeGreetingVet : t.homeGreetingFarmer)}</h1>
          <p>${escapeHtml(t.tagline)}</p>
        </div>
      </div>
      <p style="font-size:0.86rem;margin-bottom:14px;">${escapeHtml(t.homeQuickStartDesc)}</p>
      <div class="btn-row">
        <button type="button" class="btn btn-white" id="home-start-btn">
          ${ICONS.plus(18)} ${escapeHtml(t.startExam)}
        </button>
        <button type="button" class="btn" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.35);" id="home-history-btn">
          ${ICONS.history(18)} ${escapeHtml(t.viewHistory)}
        </button>
      </div>
    </div>

    ${
      state.hasUnsavedDraft
        ? `<div class="alert alert-info" style="margin-bottom:12px;">
             ${ICONS.save(18)}
             <div style="flex:1;">
               <strong>${escapeHtml(t.resumeDraftTitle)}</strong>
               <div class="small" style="margin-top:2px;">${escapeHtml(state.draft.animal?.animalName || state.draft.animal?.animalId || t.resumeDraftDesc)}</div>
               <button type="button" class="btn btn-primary btn-sm" id="home-resume-draft-btn" style="margin-top:6px;">
                 ${escapeHtml(t.resumeDraftBtn)}
               </button>
             </div>
           </div>`
        : ''
    }

    <div class="stat-grid">
      <div class="stat-tile">
        <div class="stat-value">${state.cases.length}</div>
        <div class="stat-label">${escapeHtml(t.statTotalCases)}</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value">${state.animals.length}</div>
        <div class="stat-label">${escapeHtml(t.statAnimals)}</div>
      </div>
      <div class="stat-tile">
        <div class="stat-value ${emergencyCount > 0 ? 'em' : ''}">${emergencyCount}</div>
        <div class="stat-label">${escapeHtml(t.statEmergency)}</div>
      </div>
    </div>

    <div class="alert alert-warn">
      ${ICONS.alert(18)}
      <div style="flex:1;">
        <strong>${escapeHtml(t.localStorageNoticeTitle)}</strong>
        <div style="font-size:0.81rem;margin-top:2px;">${escapeHtml(t.localStorageNoticeBody)}</div>
        <button type="button" class="btn btn-outline btn-sm" id="home-backup-btn" style="margin-top:8px;">
          ${ICONS.save(15)} ${escapeHtml(t.backupNow)}
        </button>
      </div>
    </div>

    <div class="card">
      <div class="card-title-row">
        <div class="card-title">${ICONS.history(18)} ${escapeHtml(t.recentCases)}</div>
        ${state.cases.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="home-see-all">${escapeHtml(t.viewHistory)}</button>` : ''}
      </div>
      ${
        recent.length === 0
          ? `<p class="muted" style="margin:6px 0;">${escapeHtml(t.noCasesYet)}</p>`
          : recent
              .map((c) => {
                const dis = DISEASE_KNOWLEDGE_BASE[c.diagnosis?.primaryCondition];
                const title = dis ? (lang === 'hi' ? dis.nameHi : dis.nameEn) : c.diagnosis?.primaryCondition;
                const dStr = new Date(c.createdAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
                  dateStyle: 'medium',
                });
                return `
                  <div class="history-item" style="box-shadow:none;margin-bottom:8px;">
                    <div class="history-top">
                      <div>
                        <strong style="color:var(--blue-900);">${escapeHtml(c.animal.animalId)}</strong>
                        <span class="badge badge-blue" style="margin-left:4px;">${escapeHtml(t[c.animal.species] || c.animal.species)}</span>
                        <div style="font-size:0.86rem;font-weight:700;margin-top:2px;">${escapeHtml(title)}</div>
                        <div class="small">${escapeHtml(c.caseNumber)} · ${escapeHtml(dStr)}</div>
                      </div>
                      <span class="badge badge-${c.diagnosis?.severity || 'mild'}">${escapeHtml(t[`sev_${c.diagnosis?.severity || 'mild'}`])}</span>
                    </div>
                    <div style="margin-top:8px;">
                      <button type="button" class="btn btn-outline btn-sm" data-open-case="${escapeHtml(c.id)}">
                        ${ICONS.fileText(15)} ${escapeHtml(t.viewCase)}
                      </button>
                    </div>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `;

  container.querySelector('#home-resume-draft-btn')?.addEventListener('click', () => actions.resumeSavedDraft());
  container.querySelector('#home-start-btn')?.addEventListener('click', () => {
    state.draft = createEmptyDraft();
    state.activeCaseRecord = null;
    state.hasUnsavedDraft = false;
    actions.navigate('step1');
  });
  container.querySelector('#home-history-btn')?.addEventListener('click', () => actions.navigate('history'));
  container.querySelector('#home-see-all')?.addEventListener('click', () => actions.navigate('history'));
  container.querySelector('#home-backup-btn')?.addEventListener('click', () => actions.navigate('settings'));
  container.querySelectorAll('[data-open-case]').forEach((btn) => {
    btn.addEventListener('click', () => actions.openSavedCase(btn.getAttribute('data-open-case')));
  });
}
