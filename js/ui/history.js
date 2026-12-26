import { DISEASE_KNOWLEDGE_BASE } from '../data/knowledgeBase.js';
import { formatMedicineName } from '../data/medicines.js';
import { getTranslations } from '../i18n/index.js';
import { deleteAnimalProfile, deleteCaseRecord } from '../db/storage.js';
import { ICONS } from '../utils/icons.js';
import { createEmptyDraft, escapeHtml, showToast, state } from './store.js';
import { renderConfirmModal } from './firstLaunch.js';

/**
 * Local Animal History & Search view.
 *
 * CRITICAL ANDROID KEYBOARD FIX:
 * - The search card and <input id="hist-search"> are mounted ONCE per view visit.
 * - On every `input` event (typing, deleting, clearing) or species filter click,
 *   ONLY `#hist-results` is updated in place — `#hist-search` is NEVER recreated,
 *   NEVER remounted, and NEVER loses focus or cursor position!
 * - Searches smoothly across Animal ID, Animal Name, Breed, and Case Number.
 */
export function renderHistoryView(container, actions) {
  const lang = state.settings.language;
  const t = getTranslations(lang);

  // Mount shell ONCE so #hist-search never loses focus on Android Chrome!
  container.innerHTML = `
    <div class="card">
      <h2>${escapeHtml(t.historyTitle)}</h2>
      <div class="field" style="margin-top:10px;position:relative;">
        <div style="display:flex;gap:6px;align-items:center;">
          <input
            id="hist-search"
            class="input"
            type="search"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="search"
            placeholder="${escapeHtml(t.searchAnimalPlaceholder)}"
            value="${escapeHtml(state.historySearch)}"
          />
          <button
            type="button"
            class="btn btn-outline btn-sm"
            id="hist-search-clear"
            style="flex-shrink:0;display:${state.historySearch ? 'inline-flex' : 'none'};"
            aria-label="${escapeHtml(t.clearSelectedBtn)}"
          >✕</button>
        </div>
      </div>
      <div class="btn-row-3">
        ${['all', 'cow', 'buffalo']
          .map(
            (sp) => `<button type="button" class="yn-btn ${state.historySpeciesFilter === sp ? 'active' : ''}" style="min-height:40px;font-size:0.84rem;" data-hist-sp="${sp}">
              ${escapeHtml(sp === 'all' ? t.allSpecies : t[sp])}
            </button>`
          )
          .join('')}
      </div>
    </div>
    <div id="hist-results"></div>
  `;

  const searchInput = container.querySelector('#hist-search');
  const clearBtn = container.querySelector('#hist-search-clear');
  const resultsEl = container.querySelector('#hist-results');

  const updateResults = () => {
    const q = state.historySearch.trim().toLowerCase();
    const speciesFilter = state.historySpeciesFilter;

    if (clearBtn) {
      clearBtn.style.display = state.historySearch.length > 0 ? 'inline-flex' : 'none';
    }

    container.querySelectorAll('[data-hist-sp]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-hist-sp') === speciesFilter);
    });

    const filteredAnimals = state.animals.filter((a) => {
      if (speciesFilter !== 'all' && a.species !== speciesFilter) return false;
      if (!q) return true;
      const linked = state.cases.filter((c) => c.animal?.animalId === a.animalId);
      const idMatch = String(a.animalId || '').toLowerCase().includes(q);
      const nameMatch = String(a.animalName || '').toLowerCase().includes(q);
      const breedMatch = String(a.breed || '').toLowerCase().includes(q);
      const caseMatch = linked.some(
        (c) =>
          String(c.caseNumber || '').toLowerCase().includes(q) ||
          String(c.animal?.animalName || '').toLowerCase().includes(q)
      );
      return idMatch || nameMatch || breedMatch || caseMatch;
    });

    if (filteredAnimals.length === 0) {
      resultsEl.innerHTML = `<div class="card"><p class="muted" style="margin:0;">${escapeHtml(state.animals.length === 0 ? t.noCasesYet : t.noMatchesFound)}</p></div>`;
      return;
    }

    resultsEl.innerHTML = filteredAnimals
      .map((animal) => {
        const episodes = state.cases.filter((c) => c.animal?.animalId === animal.animalId);
        const displayName = animal.animalName ? `${animal.animalName} · ` : '';
        return `
          <div class="card">
            <div class="history-top" style="margin-bottom:8px;">
              <div>
                <strong style="font-size:1.06rem;color:var(--blue-900);">${escapeHtml(displayName)}${escapeHtml(animal.animalId)}</strong>
                <span class="badge badge-blue" style="margin-left:4px;">${escapeHtml(t[animal.species])}</span>
                ${animal.breed ? `<span class="small" style="margin-left:4px;">${escapeHtml(animal.breed)}</span>` : ''}
                <div class="small">${episodes.length} ${escapeHtml(t.episodesCount)}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-teal btn-sm" data-new-ep="${escapeHtml(animal.animalId)}">
                  ${ICONS.plus(14)} ${escapeHtml(t.addNewEpisode)}
                </button>
                <button type="button" class="btn btn-danger btn-sm" style="padding:6px 8px;" data-del-animal="${escapeHtml(animal.animalId)}" title="${escapeHtml(t.delete)}">
                  ${ICONS.trash(14)}
                </button>
              </div>
            </div>

            ${episodes
              .map((ep) => {
                const dis = DISEASE_KNOWLEDGE_BASE[ep.diagnosis?.primaryCondition];
                const dTitle = dis ? (lang === 'hi' ? dis.nameHi : dis.nameEn) : ep.diagnosis?.primaryCondition;
                const dt = new Date(ep.createdAt).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
                  dateStyle: 'medium',
                });
                const abxSummary = ep.hadPreviousAntibiotics && ep.previousAntibiotics?.length
                  ? ep.previousAntibiotics
                      .map((p) => `${p.customMedicineName || formatMedicineName(p.medicineId, lang)} (${t[`out_${p.outcome}`] || p.outcome})`)
                      .join('; ')
                  : '';
                return `
                  <div class="sub-card" style="margin-bottom:8px;">
                    <div class="history-top">
                      <div>
                        <strong style="font-size:0.9rem;">${escapeHtml(dTitle)}</strong>
                        <div class="small">${escapeHtml(ep.caseNumber)} · ${escapeHtml(dt)}</div>
                        ${abxSummary ? `<div class="small" style="color:var(--blue-800);margin-top:2px;">${escapeHtml(abxSummary)}</div>` : ''}
                      </div>
                      <span class="badge badge-${ep.diagnosis?.severity || 'mild'}">${escapeHtml(t[`sev_${ep.diagnosis?.severity || 'mild'}`])}</span>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                      <button type="button" class="btn btn-outline btn-sm" data-hist-open="${escapeHtml(ep.id)}">${ICONS.fileText(14)} ${escapeHtml(t.viewCase)}</button>
                      <button type="button" class="btn btn-outline btn-sm" data-hist-culture="${escapeHtml(ep.id)}">${ICONS.flask(14)} ${escapeHtml(t.updateCultureBtn)}</button>
                      <button type="button" class="btn btn-outline btn-sm" data-hist-edit="${escapeHtml(ep.id)}">${ICONS.stethoscope(14)} ${escapeHtml(t.edit)}</button>
                      <button type="button" class="btn btn-danger btn-sm" style="margin-left:auto;padding:6px 10px;" data-hist-del="${escapeHtml(ep.id)}">${ICONS.trash(14)}</button>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;
      })
      .join('');
  };

  // Delegate clicks INSIDE #hist-results so handlers survive partial updates without touching #hist-search!
  resultsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.hasAttribute('data-new-ep')) {
      const id = btn.getAttribute('data-new-ep');
      const animal = state.animals.find((a) => a.animalId === id);
      state.draft = createEmptyDraft(animal);
      state.activeCaseRecord = null;
      actions.navigate('step1');
      return;
    }
    if (btn.hasAttribute('data-hist-open')) {
      actions.openSavedCase(btn.getAttribute('data-hist-open'));
      return;
    }
    if (btn.hasAttribute('data-hist-culture')) {
      state.cultureUpdateCaseId = btn.getAttribute('data-hist-culture');
      actions.navigate('cultureUpdate');
      return;
    }
    if (btn.hasAttribute('data-hist-edit')) {
      actions.editSavedCase(btn.getAttribute('data-hist-edit'));
      return;
    }
    if (btn.hasAttribute('data-hist-del')) {
      const id = btn.getAttribute('data-hist-del');
      renderConfirmModal({
        title: t.deleteConfirmTitle,
        body: t.deleteConfirmBody,
        confirmLabel: t.delete,
        cancelLabel: t.cancel,
        onConfirm: async () => {
          await deleteCaseRecord(id);
          await actions.refreshData();
          showToast(t.delete);
          updateResults();
        },
      });
      return;
    }
    if (btn.hasAttribute('data-del-animal')) {
      const id = btn.getAttribute('data-del-animal');
      renderConfirmModal({
        title: t.deleteAnimalConfirmTitle,
        body: t.deleteAnimalConfirmBody,
        confirmLabel: t.delete,
        cancelLabel: t.cancel,
        onConfirm: async () => {
          await deleteAnimalProfile(id);
          await actions.refreshData();
          showToast(t.delete);
          updateResults();
        },
      });
    }
  });

  // Search input listener NEVER replaces the <input> element or steals focus/cursor!
  searchInput?.addEventListener('input', (e) => {
    state.historySearch = e.target.value;
    updateResults();
  });

  // Keep keyboard active after tapping Clear button
  clearBtn?.addEventListener('click', () => {
    state.historySearch = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    updateResults();
  });

  // Species filter buttons update ONLY #hist-results (never remount #hist-search!)
  container.querySelectorAll('[data-hist-sp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historySpeciesFilter = btn.getAttribute('data-hist-sp');
      updateResults();
    });
  });

  updateResults();
}
