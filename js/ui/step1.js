import { getTranslations } from '../i18n/index.js';
import { getAnimalById, getCasesForAnimal } from '../db/storage.js';
import { evaluateClinicalGroupCompleteness } from '../engine/diagnosticEngine.js';
import { compressImageFile, formatBytes } from '../utils/imageProcessor.js';
import { ICONS } from '../utils/icons.js';
import { escapeHtml, renderSaveBarHtml, showToast, state } from './store.js';

const UDDER_IDS = [
  'none',
  'swelling',
  'heat',
  'pain',
  'hardness',
  'redness',
  'fibrosis',
  'reduced_milk_yield',
  'shrunken_quarter',
  'cold_discolored_skin',
];

const MILK_IDS = [
  'normal',
  'clots',
  'flakes',
  'watery',
  'yellow',
  'blood',
  'pus_like',
  'brown_discolored',
  'thin_serous',
  'other',
];

const GENERAL_IDS = [
  'normal',
  'fever',
  'appetite_reduced',
  'appetite_loss',
  'weakness',
  'dehydration',
  'recumbency',
  'rapid_deterioration',
  'other',
];

const DURATION_IDS = ['lt_24h', 'd_1_3', 'd_4_7', 'gt_7d', 'recurrent_chronic'];

export function renderStepperHtml(activeStep, t) {
  const steps = [
    { id: 'step1', num: 1, label: t.step1Label },
    { id: 'step2', num: 2, label: t.step2Label },
    { id: 'step3', num: 3, label: t.step3Label },
  ];
  return `<nav class="stepper" aria-label="Examination steps">
    ${steps
      .map((s) => {
        const cls = s.num === activeStep ? 'active' : s.num < activeStep ? 'done' : '';
        return `<button type="button" class="step-pill ${cls}" data-step-nav="${s.id}">
          <span class="step-num">${s.num < activeStep ? ICONS.check(12) : s.num}</span>
          <span>${escapeHtml(s.label)}</span>
        </button>`;
      })
      .join('')}
  </nav>`;
}

function toggleArrayValue(arr, value, exclusiveToken = null) {
  const set = new Set(arr);
  if (exclusiveToken) {
    if (value === exclusiveToken) {
      return set.has(exclusiveToken) ? [] : [exclusiveToken];
    }
    set.delete(exclusiveToken);
  }
  if (set.has(value)) set.delete(value);
  else set.add(value);
  return Array.from(set);
}

/**
 * Fixed Android Chrome camera & gallery photo slot:
 * Explicit <button type="button"> triggers hidden <input type="file"> synchronously
 * outside <label>, avoiding flex-label click drops on Android Chrome!
 * Gallery omits `capture` so Android opens the true file/image picker.
 */
function renderPhotoSlot(slotKey, photo, label, t) {
  return `
    <div class="photo-slot" data-photo-slot="${slotKey}">
      <div class="photo-slot-title">${escapeHtml(label)}</div>
      <input id="inp-${slotKey}-cam" type="file" accept="image/*" capture="environment" style="display:none;" data-photo-input="${slotKey}" />
      <input id="inp-${slotKey}-gal" type="file" accept="image/*" style="display:none;" data-photo-input="${slotKey}" />
      ${
        photo && photo.dataUrl
          ? `<img src="${photo.dataUrl}" alt="${escapeHtml(label)}" class="photo-preview" />
             <div class="small" style="margin-bottom:8px;">
               ${escapeHtml(t.photoCompressedInfo)}: ${escapeHtml(formatBytes(photo.compressedSizeBytes))}
             </div>
             <div class="btn-row" style="flex-wrap:wrap;">
               <button type="button" class="btn btn-outline btn-sm" data-trigger-input="inp-${slotKey}-cam">
                 ${ICONS.camera(15)} ${escapeHtml(t.takePhoto)}
               </button>
               <button type="button" class="btn btn-outline btn-sm" data-trigger-input="inp-${slotKey}-gal">
                 ${ICONS.image(15)} ${escapeHtml(t.chooseGallery)}
               </button>
               <button type="button" class="btn btn-danger btn-sm" data-photo-del="${slotKey}">
                 ${ICONS.trash(15)} ${escapeHtml(t.remove)}
               </button>
             </div>`
          : `<div style="padding:14px 0;color:var(--text-soft);">${ICONS.image(34)}</div>
             <div class="btn-row" style="flex-wrap:wrap;">
               <button type="button" class="btn btn-primary btn-sm" data-trigger-input="inp-${slotKey}-cam">
                 ${ICONS.camera(15)} ${escapeHtml(t.takePhoto)}
               </button>
               <button type="button" class="btn btn-outline btn-sm" data-trigger-input="inp-${slotKey}-gal">
                 ${ICONS.image(15)} ${escapeHtml(t.chooseGallery)}
               </button>
             </div>`
      }
    </div>
  `;
}

export function renderStep1(container, actions) {
  const t = getTranslations(state.settings.language);
  const d = state.draft;
  let existingCount = 0;

  const paint = () => {
    const qSet = new Set(d.symptoms.affectedQuarters);
    const udSet = new Set(d.symptoms.udderSymptoms);
    const mkSet = new Set(d.symptoms.milkAppearance);
    const gcSet = new Set(d.symptoms.generalCondition);
    const groupCheck = evaluateClinicalGroupCompleteness(d.symptoms);

    container.innerHTML = `
      ${renderStepperHtml(1, t)}
      ${renderSaveBarHtml(t, ICONS.save(15))}

      <div class="card">
        <h2>${escapeHtml(t.step1Title)}</h2>
        <p class="small" style="margin-top:3px;">${escapeHtml(t.step1Subtitle)}</p>

        <div class="alert ${groupCheck.isComplete ? 'alert-info' : 'alert-warn'}" style="margin-top:10px;padding:8px 10px;font-size:0.8rem;">
          ${groupCheck.isComplete ? ICONS.check(16) : ICONS.info(16)}
          <span>${escapeHtml(t.clinicalGroupsProgress)}: <strong>${groupCheck.completedCount}/4</strong>
            ${groupCheck.isComplete ? escapeHtml(t.clinicalGroupsReady) : escapeHtml(t.clinicalGroupsNeeded)}
          </span>
        </div>

        <div class="field" style="margin-top:12px;">
          <label>${escapeHtml(t.species)} <span style="color:var(--sev-em-border);">*</span></label>
          <div class="grid-2">
            <button type="button" class="species-btn ${d.animal.species === 'cow' ? 'selected' : ''}" data-species="cow">
              <span style="font-size:1.7rem;" aria-hidden="true">🐄</span>
              <span>${escapeHtml(t.cow)}</span>
            </button>
            <button type="button" class="species-btn ${d.animal.species === 'buffalo' ? 'selected' : ''}" data-species="buffalo">
              <span style="font-size:1.7rem;" aria-hidden="true">🐃</span>
              <span>${escapeHtml(t.buffalo)}</span>
            </button>
          </div>
        </div>

        <div class="grid-2">
          <div class="field">
            <label for="s1-state">${escapeHtml(t.stateRegionLabel)}</label>
            <select id="s1-state" class="select">
              <option value="Haryana" ${(d.animal.state || 'Haryana') === 'Haryana' ? 'selected' : ''}>${escapeHtml(t.state_Haryana)}</option>
              <option value="Punjab" ${d.animal.state === 'Punjab' ? 'selected' : ''}>${escapeHtml(t.state_Punjab)}</option>
            </select>
          </div>
          <div class="field">
            <label for="s1-duration">${escapeHtml(t.durationLabel)}</label>
            <select id="s1-duration" class="select">
              ${DURATION_IDS.map((id) => `<option value="${id}" ${d.symptoms.duration === id ? 'selected' : ''}>${escapeHtml(t[`dur_${id}`])}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="s1-animal-id">${escapeHtml(t.animalId)} <span class="small">(${escapeHtml(t.optional)})</span></label>
          <div style="display:flex;gap:8px;">
            <input id="s1-animal-id" class="input" type="text" list="existing-animals-list"
              placeholder="${escapeHtml(t.animalIdPlaceholder)}"
              value="${escapeHtml(d.animal.animalId)}" />
            <button type="button" class="btn btn-outline btn-sm" id="s1-lookup-btn" style="flex-shrink:0;" aria-label="${escapeHtml(t.search)}">
              ${ICONS.search(16)}
            </button>
          </div>
          <datalist id="existing-animals-list">
            ${state.animals.map((a) => `<option value="${escapeHtml(a.animalId)}">${escapeHtml(a.species)} (${a.caseCount})</option>`).join('')}
          </datalist>
          <div id="s1-existing-banner" style="margin-top:6px;">
            ${
              existingCount > 0
                ? `<div class="alert alert-info" style="margin:0;padding:8px 10px;">
                    ${ICONS.info(16)}
                    <span>${escapeHtml(t.existingAnimalFound)} <strong>${existingCount}</strong></span>
                  </div>`
                : ''
            }
          </div>
        </div>

        <div class="grid-2">
          <div class="field">
            <label for="s1-animal-name">${escapeHtml(t.animalNameLabel)} <span class="small">(${escapeHtml(t.optional)})</span></label>
            <input id="s1-animal-name" class="input" type="text" placeholder="${escapeHtml(t.animalNamePlaceholder)}" value="${escapeHtml(d.animal.animalName || '')}" />
          </div>
          <div class="field">
            <label for="s1-breed">${escapeHtml(t.breed)} <span class="small">(${escapeHtml(t.optional)})</span></label>
            <input id="s1-breed" class="input" type="text" placeholder="${escapeHtml(t.breedPlaceholder)}" value="${escapeHtml(d.animal.breed)}" />
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="s1-lact-num">${escapeHtml(t.lactationNumber)}</label>
            <input id="s1-lact-num" class="input" type="number" min="1" max="20" inputmode="numeric" value="${escapeHtml(d.animal.lactationNumber)}" />
          </div>
          <div class="field">
            <label for="s1-lact-status">${escapeHtml(t.lactationStatus)}</label>
            <select id="s1-lact-status" class="select">
              ${['lactating', 'fresh', 'dry', 'unknown']
                .map((id) => `<option value="${id}" ${d.animal.lactationStatus === id ? 'selected' : ''}>${escapeHtml(t[`lact_${id}`])}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="s1-calving-date">${escapeHtml(t.calvingDate)}</label>
          <input id="s1-calving-date" class="input" type="date" value="${escapeHtml(d.animal.calvingDate)}" />
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">
          ${ICONS.flask(18)} ${escapeHtml(t.milkAppearanceTitle)}
          ${groupCheck.milk_appearance ? `<span class="badge badge-teal" style="margin-left:auto;">✓</span>` : `<span class="badge badge-amber" style="margin-left:auto;">1</span>`}
        </div>
        <div class="choice-grid">
          ${MILK_IDS.map((id) => {
            const sel = mkSet.has(id);
            const danger = id === 'blood' || id === 'brown_discolored';
            return `<button type="button" class="choice-tile ${sel ? 'selected' : ''} ${danger ? 'danger' : ''}" data-milk="${id}">
              <span class="check-box">${sel ? ICONS.check(14) : ''}</span>
              <span>${escapeHtml(t[`mk_${id}`] || id)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">
          ${ICONS.stethoscope(18)} ${escapeHtml(t.udderSymptomsTitle)}
          ${groupCheck.udder_examination ? `<span class="badge badge-teal" style="margin-left:auto;">✓</span>` : `<span class="badge badge-amber" style="margin-left:auto;">2</span>`}
        </div>
        <div class="choice-grid">
          ${UDDER_IDS.map((id) => {
            const sel = udSet.has(id);
            const danger = id === 'cold_discolored_skin';
            return `<button type="button" class="choice-tile ${sel ? 'selected' : ''} ${danger ? 'danger' : ''}" data-udder="${id}">
              <span class="check-box">${sel ? ICONS.check(14) : ''}</span>
              <span>${escapeHtml(t[`ud_${id}`] || id)}</span>
            </button>`;
          }).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:10px;">
          ${ICONS.alert(18)} ${escapeHtml(t.generalConditionTitle)}
          ${groupCheck.general_condition ? `<span class="badge badge-teal" style="margin-left:auto;">✓</span>` : `<span class="badge badge-amber" style="margin-left:auto;">3</span>`}
        </div>
        <div class="choice-grid">
          ${GENERAL_IDS.map((id) => {
            const sel = gcSet.has(id);
            const danger = id === 'appetite_loss' || id === 'dehydration' || id === 'recumbency' || id === 'rapid_deterioration';
            return `<button type="button" class="choice-tile ${sel ? 'selected' : ''} ${danger ? 'danger' : ''}" data-gen="${id}">
              <span class="check-box">${sel ? ICONS.check(14) : ''}</span>
              <span>${escapeHtml(t[`gc_${id}`] || id)}</span>
            </button>`;
          }).join('')}
        </div>
        ${
          gcSet.has('other')
            ? `<div class="field" style="margin-top:10px;">
                 <input id="s1-gen-other" class="input" type="text" placeholder="${escapeHtml(t.otherConditionPlaceholder)}" value="${escapeHtml(d.symptoms.otherGeneralConditionText)}" />
               </div>`
            : ''
        }
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:4px;">
          ${escapeHtml(t.quartersTitle)}
          ${groupCheck.pattern_duration_quarters ? `<span class="badge badge-teal" style="margin-left:auto;">✓</span>` : `<span class="badge badge-amber" style="margin-left:auto;">4</span>`}
        </div>
        <p class="small" style="margin-bottom:8px;">${escapeHtml(t.quartersHelper)}</p>
        <div class="udder-wrap">
          <div class="udder-grid-visual" role="group" aria-label="${escapeHtml(t.quartersTitle)}">
            ${['front_left', 'front_right', 'rear_left', 'rear_right']
              .map((q) => {
                const isSel = qSet.has(q) || qSet.has('all');
                const code = q === 'front_left' ? 'FL' : q === 'front_right' ? 'FR' : q === 'rear_left' ? 'RL' : 'RR';
                return `<button type="button" class="udder-q-btn ${isSel ? 'selected' : ''}" data-quarter="${q}">
                  <span>${code}</span>
                  <span class="q-sub">${escapeHtml(t[`q_${q}`].replace(` (${code})`, ''))}</span>
                </button>`;
              })
              .join('')}
          </div>
        </div>
        <div class="choice-grid">
          ${['multiple', 'all', 'unknown']
            .map((q) => {
              const sel = qSet.has(q);
              return `<button type="button" class="choice-tile ${sel ? 'selected' : ''}" data-quarter="${q}">
                <span class="check-box">${sel ? ICONS.check(14) : ''}</span>
                <span>${escapeHtml(t[`q_${q}`] || q)}</span>
              </button>`;
            })
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px;">${ICONS.camera(18)} ${escapeHtml(t.milkPhotosTitle)}</div>
        <div class="alert alert-info" style="font-size:0.8rem;padding:8px 10px;">
          ${ICONS.info(16)}
          <span>${escapeHtml(t.milkPhotosWarning)}</span>
        </div>
        <div class="photo-grid">
          ${renderPhotoSlot('milkPhoto1', d.symptoms.milkPhoto1, t.photo1Label, t)}
          ${renderPhotoSlot('milkPhoto2', d.symptoms.milkPhoto2, t.photo2Label, t)}
        </div>
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline" id="s1-back">${ICONS.arrowLeft(18)} ${escapeHtml(t.back)}</button>
        <button type="button" class="btn btn-teal" id="s1-next">${escapeHtml(t.next)} ${ICONS.arrowRight(18)}</button>
      </div>
    `;

    // Stepper navigation
    container.querySelectorAll('[data-step-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-step-nav');
        if (target === 'step2') actions.navigate('step2');
        if (target === 'step3') actions.runAndShowDiagnosis();
      });
    });

    // Species
    container.querySelectorAll('[data-species]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.animal.species = btn.getAttribute('data-species');
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    container.querySelector('#s1-state')?.addEventListener('change', (e) => {
      d.animal.state = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-animal-id')?.addEventListener('input', (e) => {
      d.animal.animalId = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-animal-name')?.addEventListener('input', (e) => {
      d.animal.animalName = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-breed')?.addEventListener('input', (e) => {
      d.animal.breed = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-lact-num')?.addEventListener('input', (e) => {
      d.animal.lactationNumber = e.target.value ? Number(e.target.value) : '';
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-lact-status')?.addEventListener('change', (e) => {
      d.animal.lactationStatus = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-calving-date')?.addEventListener('change', (e) => {
      d.animal.calvingDate = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-duration')?.addEventListener('change', (e) => {
      d.symptoms.duration = e.target.value;
      actions.scheduleAutoSave?.();
    });
    container.querySelector('#s1-gen-other')?.addEventListener('input', (e) => {
      d.symptoms.otherGeneralConditionText = e.target.value;
      actions.scheduleAutoSave?.();
    });

    // Existing animal lookup
    container.querySelector('#s1-lookup-btn')?.addEventListener('click', async () => {
      const id = d.animal.animalId.trim();
      if (!id) return;
      const found = await getAnimalById(id);
      if (found) {
        d.animal.species = found.species;
        d.animal.animalName = found.animalName || d.animal.animalName || '';
        d.animal.breed = found.breed || d.animal.breed;
        d.animal.state = found.state || d.animal.state;
        if (found.lactationNumber) d.animal.lactationNumber = found.lactationNumber;
        if (found.calvingDate) d.animal.calvingDate = found.calvingDate;
        if (found.lactationStatus) d.animal.lactationStatus = found.lactationStatus;
        const cases = await getCasesForAnimal(found.animalId);
        existingCount = cases.length;
        showToast(`${t.existingAnimalFound} ${existingCount}`);
        actions.scheduleAutoSave?.();
        paint();
      } else {
        existingCount = 0;
        paint();
      }
    });

    // Symptom toggles
    container.querySelectorAll('[data-udder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.symptoms.udderSymptoms = toggleArrayValue(d.symptoms.udderSymptoms, btn.getAttribute('data-udder'), 'none');
        actions.scheduleAutoSave?.();
        paint();
      });
    });
    container.querySelectorAll('[data-milk]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.symptoms.milkAppearance = toggleArrayValue(d.symptoms.milkAppearance, btn.getAttribute('data-milk'), 'normal');
        actions.scheduleAutoSave?.();
        paint();
      });
    });
    container.querySelectorAll('[data-gen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.symptoms.generalCondition = toggleArrayValue(d.symptoms.generalCondition, btn.getAttribute('data-gen'), 'normal');
        actions.scheduleAutoSave?.();
        paint();
      });
    });
    container.querySelectorAll('[data-quarter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-quarter');
        const set = new Set(d.symptoms.affectedQuarters);
        if (q === 'all' || q === 'unknown') {
          d.symptoms.affectedQuarters = set.has(q) ? [] : [q];
        } else {
          set.delete('all');
          set.delete('unknown');
          if (set.has(q)) set.delete(q);
          else set.add(q);
          d.symptoms.affectedQuarters = Array.from(set);
        }
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    // FIXED Android Chrome Camera & Gallery button triggers!
    container.querySelectorAll('[data-trigger-input]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inputId = btn.getAttribute('data-trigger-input');
        const input = container.querySelector(`#${inputId}`);
        if (input) {
          input.value = '';
          input.click();
        }
      });
    });

    container.querySelectorAll('[data-photo-input]').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const slot = inp.getAttribute('data-photo-input');
        showToast(t.photoProcessing, 1500);
        try {
          const compressed = await compressImageFile(
            file,
            slot === 'milkPhoto1' ? 'milk_sample_1' : 'milk_sample_2'
          );
          d.symptoms[slot] = compressed;
          inp.value = '';
          actions.scheduleAutoSave?.();
          paint();
        } catch {
          showToast(t.photoError || 'Unable to process image.');
        }
      });
    });

    container.querySelectorAll('[data-photo-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        d.symptoms[btn.getAttribute('data-photo-del')] = null;
        actions.scheduleAutoSave?.();
        paint();
      });
    });

    container.querySelector('#btn-manual-save')?.addEventListener('click', () => {
      actions.manualSaveCurrentCase?.();
    });
    container.querySelector('#s1-back')?.addEventListener('click', () => actions.navigate('home'));
    container.querySelector('#s1-next')?.addEventListener('click', () => actions.navigate('step2'));
  };

  paint();
}
