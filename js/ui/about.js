import { KNOWLEDGE_BASE_LAST_UPDATED, KNOWLEDGE_BASE_VERSION, RESEARCH_SOURCES } from '../data/researchSources.js';
import { getTranslations } from '../i18n/index.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, state } from './store.js';

export function renderAboutView(container, actions) {
  const t = getTranslations(state.settings.language);
  const sources = Object.values(RESEARCH_SOURCES);

  container.innerHTML = `
    <div class="card" style="text-align:center;">
      <img src="./public/logo.png" alt="AR Mastitis Pro Logo" style="width:76px;height:76px;margin:0 auto 10px;border-radius:16px;" />
      <h2>${escapeHtml(t.appName)}</h2>
      <p class="small" style="margin-top:3px;">${escapeHtml(t.tagline)}</p>
      <div class="badge-row" style="justify-content:center;margin-top:8px;">
        <span class="badge badge-blue">${escapeHtml(t.versionLabel)} 1.0.0</span>
        <span class="badge badge-teal">${escapeHtml(t.kbVersionLabel)}: ${escapeHtml(KNOWLEDGE_BASE_VERSION)}</span>
      </div>
      <p class="small" style="margin-top:4px;">${escapeHtml(KNOWLEDGE_BASE_LAST_UPDATED)}</p>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.alert(18)} ${escapeHtml(t.disclaimerMenu)}</div>
      <div class="disclaimer-box">
        <p style="margin:0 0 6px;"><strong>${escapeHtml(t.disclaimerIntro)}</strong></p>
        <p style="margin:0 0 8px;font-size:0.84rem;">${escapeHtml(t.masterDisclaimerText)}</p>
        <ol>${t.disclaimerPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ol>
      </div>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.shield(18)} ${escapeHtml(t.roadmapTitle)}</div>
      <ul style="margin:0;padding-left:18px;font-size:0.88rem;">
        <li style="margin-bottom:6px;">${escapeHtml(t.phase1Status)}</li>
        <li style="margin-bottom:6px;">${escapeHtml(t.phase2Status)}</li>
        <li style="margin-bottom:6px;">${escapeHtml(t.phase3Status)}</li>
      </ul>
      <div class="alert alert-info" style="margin-top:10px;margin-bottom:0;font-size:0.81rem;">
        ${ICONS.info(16)}
        <span>${escapeHtml(t.validationNote)}</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title" style="margin-bottom:8px;">${ICONS.fileText(18)} ${escapeHtml(t.researchSourcesMenu)}</div>
      <ul class="source-list">
        ${sources
          .map(
            (s) => `<li>
              <strong>${escapeHtml(s.title)}</strong> (${escapeHtml(s.year)})
              <div class="small" style="color:var(--blue-800);font-weight:600;">${escapeHtml(s.authorsOrOrg)}</div>
              <div class="small" style="margin-top:2px;">${escapeHtml(s.summary)}</div>
              <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="small" style="word-break:break-all;">${escapeHtml(s.url)}</a>
            </li>`
          )
          .join('')}
      </ul>
    </div>

    <div style="text-align:center;margin:8px 0 18px;">
      <button type="button" id="about-admin-link" style="background:none;border:none;color:var(--text-soft);font-size:0.74rem;text-decoration:underline;cursor:pointer;padding:6px;">
        ${escapeHtml(t.arAdminAccessLink)}
      </button>
    </div>
  `;

  container.querySelector('#about-admin-link')?.addEventListener('click', () => {
    if (actions?.navigate) actions.navigate('admin');
  });
}
