import { MEDICINE_CATEGORIES, getAllMedicines, getMedicinesByCategory } from '../data/medicines.js';
import { isMedicineEligibleForRecommendation } from '../data/regulations.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml } from './store.js';

/**
 * Reusable searchable, scrollable, expandable categorized medicine checklist.
 * Strictly organizes medicines into 5 categories:
 *   1. injectable_antibiotics
 *   2. intramammary_infusions
 *   3. anti_inflammatory
 *   4. steroids
 *   5. other_custom
 *
 * Prohibited medicines are NEVER displayed in recommendation/selectable checklists.
 */
export function renderMedicineChecklist(hostEl, options) {
  const {
    idPrefix = 'mc',
    lang = 'en',
    t,
    regulatoryRules = [],
    selectedIds = [], // array of medicineId or 'custom:<name>'
    customEntries = [], // array of { token: 'custom:<name>', label: string, activeIngredients?: string }
    variant = 'default', // 'default' | 'lab-s' | 'lab-r' | 'lab-i'
    allowAntibioticsOnly = false,
    allowCategories = MEDICINE_CATEGORIES,
    searchQuery = '',
    expandedCategories = new Set(['injectable_antibiotics', 'intramammary_infusions']),
    onSearchChange,
    onToggleCategory,
    onToggleItem,
    onAddCustom,
    onClearAll,
  } = options;

  const selectedSet = new Set(selectedIds);
  const eligibleMedicines = getAllMedicines().filter((m) => {
    if (allowAntibioticsOnly && !m.isAntibiotic) return false;
    // STRICT: Never display prohibited medicines as selectable options!
    return isMedicineEligibleForRecommendation(m, regulatoryRules);
  });

  const q = String(searchQuery || '').trim().toLowerCase();

  const matchesSearch = (med) => {
    if (!q) return true;
    const hay = [med.nameEn, med.nameHi, ...(med.activeIngredients || [])].join(' ').toLowerCase();
    return hay.includes(q);
  };

  const catLabels = {
    injectable_antibiotics: t.medCat_injectable_antibiotics,
    intramammary_infusions: t.medCat_intramammary_infusions,
    anti_inflammatory: t.medCat_anti_inflammatory,
    steroids: t.medCat_steroids,
    other_custom: t.medCat_other_custom,
  };

  const totalSelected = selectedIds.length;
  let visibleMatches = 0;

  const categoriesHtml = allowCategories
    .map((catId) => {
      if (catId === 'other_custom') {
        const filteredCustom = customEntries.filter(
          (c) =>
            !q ||
            `${c.label} ${c.activeIngredients || ''}`.toLowerCase().includes(q)
        );
        const selInCat = filteredCustom.filter((c) => selectedSet.has(c.token)).length;
        const isOpen = expandedCategories.has(catId) || q.length > 0;
        visibleMatches += filteredCustom.length;

        return `
          <div class="med-cat" data-mc-cat="${catId}">
            <button type="button" class="med-cat-header" data-mc-toggle-cat="${catId}" aria-expanded="${isOpen}">
              <span>${escapeHtml(catLabels[catId])}</span>
              <span class="med-cat-meta">
                ${selInCat > 0 ? `<span class="badge badge-teal">${selInCat}</span>` : ''}
                <span>(${filteredCustom.length})</span>
                <span class="med-chevron ${isOpen ? 'open' : ''}">▼</span>
              </span>
            </button>
            ${
              isOpen
                ? `<div class="med-cat-body">
                     ${filteredCustom
                       .map((c) => {
                         const isSel = selectedSet.has(c.token);
                         return `
                           <button type="button" class="med-item-check ${isSel ? `selected ${variant !== 'default' ? variant : ''}` : ''}" data-mc-item="${escapeHtml(c.token)}">
                             <span class="med-checkbox-box">${isSel ? ICONS.check(15) : ''}</span>
                             <span class="med-item-info">
                               <span class="med-item-name">${escapeHtml(c.label)}</span>
                               ${c.activeIngredients ? `<div class="med-item-sub">${escapeHtml(c.activeIngredients)}</div>` : `<div class="med-item-sub">${escapeHtml(t.customMedicineTag)}</div>`}
                             </span>
                           </button>`;
                       })
                       .join('')}
                     <div class="med-custom-form">
                       <input type="text" class="input" style="min-height:42px;font-size:0.88rem;" id="${idPrefix}-custom-name" placeholder="${escapeHtml(t.customMedicinePlaceholder)}" />
                       <input type="text" class="input" style="min-height:40px;font-size:0.84rem;" id="${idPrefix}-custom-actives" placeholder="${escapeHtml(t.activeIngredientsPlaceholder)}" />
                       <button type="button" class="btn btn-outline btn-sm" id="${idPrefix}-add-custom">
                         ${ICONS.plus(15)} ${escapeHtml(t.addCustomDrugBtn)}
                       </button>
                     </div>
                   </div>`
                : ''
            }
          </div>`;
      }

      const catMeds = getMedicinesByCategory(catId, eligibleMedicines).filter(matchesSearch);
      if (q && catMeds.length === 0) return '';
      if (allowAntibioticsOnly && catMeds.length === 0) return '';

      visibleMatches += catMeds.length;
      const selInCat = catMeds.filter((m) => selectedSet.has(m.id)).length;
      const isOpen = expandedCategories.has(catId) || q.length > 0;

      return `
        <div class="med-cat" data-mc-cat="${catId}">
          <button type="button" class="med-cat-header" data-mc-toggle-cat="${catId}" aria-expanded="${isOpen}">
            <span>${escapeHtml(catLabels[catId])}</span>
            <span class="med-cat-meta">
              ${selInCat > 0 ? `<span class="badge badge-teal">${selInCat}</span>` : ''}
              <span>(${catMeds.length})</span>
              <span class="med-chevron ${isOpen ? 'open' : ''}">▼</span>
            </span>
          </button>
          ${
            isOpen
              ? `<div class="med-cat-body">
                   ${catMeds
                     .map((m) => {
                       const isSel = selectedSet.has(m.id);
                       const primaryLabel = lang === 'hi' ? m.nameHi : m.nameEn;
                       const secondaryLabel = lang === 'hi' ? m.nameEn : m.nameHi;
                       const nonAbxNote = !m.isAntibiotic ? ` · ${t.notAntibioticShort}` : '';
                       return `
                         <button type="button" class="med-item-check ${isSel ? `selected ${variant !== 'default' ? variant : ''}` : ''}" data-mc-item="${escapeHtml(m.id)}">
                           <span class="med-checkbox-box">${isSel ? ICONS.check(15) : ''}</span>
                           <span class="med-item-info">
                             <span class="med-item-name">${escapeHtml(primaryLabel)}</span>
                             <div class="med-item-sub">${escapeHtml(secondaryLabel)} · ${escapeHtml((m.activeIngredients || []).join(' + '))}${escapeHtml(nonAbxNote)}</div>
                           </span>
                         </button>`;
                     })
                     .join('')}
                 </div>`
              : ''
          }
        </div>`;
    })
    .join('');

  hostEl.innerHTML = `
    <div class="med-checklist">
      <div class="med-checklist-top">
        <div class="med-search-wrap">
          ${ICONS.search(16)}
          <input type="search" class="med-search-input" id="${idPrefix}-search" placeholder="${escapeHtml(t.medSearchPlaceholder)}" value="${escapeHtml(searchQuery)}" autocomplete="off" />
        </div>
        <div class="med-toolbar">
          <span class="med-count-badge">${ICONS.check(13)} ${escapeHtml(t.selectedCountLabel)}: ${totalSelected}</span>
          ${
            totalSelected > 0
              ? `<button type="button" class="btn btn-outline btn-sm" style="min-height:30px;padding:3px 10px;font-size:0.76rem;" id="${idPrefix}-clear-all">
                   ${escapeHtml(t.clearSelectedBtn)}
                 </button>`
              : `<span class="small">${escapeHtml(t.multiSelectHint)}</span>`
          }
        </div>
      </div>
      <div class="med-scroll-area">
        ${visibleMatches === 0 && q ? `<div class="med-empty">${escapeHtml(t.medNoSearchResults)}</div>` : ''}
        ${categoriesHtml}
      </div>
    </div>
  `;

  // Bind search (preserve caret nicely)
  const searchEl = hostEl.querySelector(`#${idPrefix}-search`);
  searchEl?.addEventListener('input', (e) => {
    const val = e.target.value;
    const pos = e.target.selectionStart;
    onSearchChange(val, pos);
  });

  hostEl.querySelectorAll('[data-mc-toggle-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onToggleCategory(btn.getAttribute('data-mc-toggle-cat'));
    });
  });

  hostEl.querySelectorAll('[data-mc-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onToggleItem(btn.getAttribute('data-mc-item'));
    });
  });

  hostEl.querySelector(`#${idPrefix}-clear-all`)?.addEventListener('click', () => {
    if (onClearAll) onClearAll();
  });

  hostEl.querySelector(`#${idPrefix}-add-custom`)?.addEventListener('click', () => {
    const name = String(hostEl.querySelector(`#${idPrefix}-custom-name`)?.value || '').trim();
    const actives = String(hostEl.querySelector(`#${idPrefix}-custom-actives`)?.value || '').trim();
    if (!name) return;
    if (onAddCustom) onAddCustom(name, actives);
  });
}
