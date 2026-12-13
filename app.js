(() => {
  'use strict';

  const STORAGE_KEY = 'ars425_boundary_state_v1';
  const FRAME_COUNT = 10;

  const SERIES_CONFIG = [
    {
      id: 1,
      code: '01',
      label: 'Series 01',
      aspectClass: 'ratio-2-3',
      prefix: 's01',
    },
    {
      id: 2,
      code: '02',
      label: 'Series 02',
      aspectClass: 'ratio-3-2',
      prefix: 's02',
    },
    {
      id: 3,
      code: '03',
      label: 'Series 03',
      aspectClass: 'ratio-5-6',
      prefix: 's03',
    },
  ];

  const padFrame = (n) => String(n).padStart(2, '0');
  const fullSrc = (prefix, frame) => `assets/full/${prefix}_${padFrame(frame)}.webp`;
  const thumbSrc = (prefix, frame) => `assets/thumb/${prefix}_${padFrame(frame)}.webp`;

  const preloadedUrls = new Set();
  function preloadImage(url) {
    if (preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const img = new Image();
    img.src = url;
  }

  function preloadAroundFrame(series, frame) {
    preloadImage(fullSrc(series.prefix, 1));
    preloadImage(fullSrc(series.prefix, frame));
    if (frame > 1) preloadImage(fullSrc(series.prefix, frame - 1));
    if (frame < FRAME_COUNT) preloadImage(fullSrc(series.prefix, frame + 1));
  }

  function loadStoredBoundaries() {
    const empty = { 1: null, 2: null, 3: null };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.boundaries) return empty;
      const next = { ...empty };
      for (const s of SERIES_CONFIG) {
        const val = parsed.boundaries[s.id];
        if (Number.isInteger(val) && val >= 1 && val <= FRAME_COUNT) {
          next[s.id] = val;
        }
      }
      return next;
    } catch {
      return empty;
    }
  }

  function saveBoundaries(boundaries) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ boundaries }));
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  const state = {
    boundaries: loadStoredBoundaries(),
    modules: {
      1: { activeFrame: 1, viewMode: 'stage' },
      2: { activeFrame: 1, viewMode: 'stage' },
      3: { activeFrame: 1, viewMode: 'stage' },
    },
    comparingSeriesId: null,
  };

  const seriesContainer = document.getElementById('series-container');
  const summaryContent = document.getElementById('summary-content');
  const resetAllBtn = document.getElementById('reset-all-btn');
  const navProgressCount = document.getElementById('nav-progress-count');

  function formatZoneReadoutHtml(boundary) {
    if (boundary === null) {
      return '<span>Inspect frames 01–10 and mark your cutoff.</span>';
    }
    const photoRange = boundary === 1 ? '01' : `01–${padFrame(boundary)}`;
    const aiRange =
      boundary === FRAME_COUNT
        ? 'None'
        : boundary + 1 === FRAME_COUNT
          ? padFrame(FRAME_COUNT)
          : `${padFrame(boundary + 1)}–${padFrame(FRAME_COUNT)}`;

    return `
      <span class="zone-pill-photo">${photoRange} Photograph</span>
      <span aria-hidden="true">·</span>
      <span class="zone-pill-ai">${aiRange} AI-Generated</span>
    `;
  }

  function getZoneClass(frame, boundary) {
    if (boundary === null) return '';
    return frame <= boundary ? 'zone-photo' : 'zone-ai';
  }

  function renderModule(series) {
    const modState = state.modules[series.id];
    const boundary = state.boundaries[series.id];
    const activeFrame = modState.activeFrame;
    const isStage = modState.viewMode === 'stage';

    if (state.comparingSeriesId === series.id) {
      state.comparingSeriesId = null;
    }

    preloadAroundFrame(series, activeFrame);

    let section = document.getElementById(`series-${series.id}`);
    if (!section) {
      section = document.createElement('section');
      section.id = `series-${series.id}`;
      section.className = 'series-module';
      section.tabIndex = 0;
      section.setAttribute('aria-labelledby', `series-title-${series.id}`);
      seriesContainer.appendChild(section);
    }

    const activeEl = document.activeElement;
    let focusSnapshot = null;
    if (activeEl && section.contains(activeEl)) {
      focusSnapshot = {
        isSection: activeEl === section,
        action: activeEl.dataset?.action || null,
        view: activeEl.dataset?.view || null,
        frame: activeEl.dataset?.frame || null,
      };
    }

    const statusText =
      boundary === null ? 'Unselected' : `Boundary: ${padFrame(boundary)}`;

    const stageHtml = `
      <div class="module-body">
        <div class="stage-viewport">
          <div class="stage-badge-top-left" data-stage-badge="${series.id}">
            <span data-stage-frame-num="${series.id}">${padFrame(activeFrame)}</span>
            <span class="stage-badge-compare" data-stage-compare-tag="${series.id}" hidden>Comparing 01</span>
          </div>

          <button
            type="button"
            class="stage-compare-btn"
            data-action="compare"
            data-series="${series.id}"
            ${activeFrame === 1 ? 'disabled title="Already viewing Frame 01"' : ''}
          >
            Hold to Compare with 01
          </button>

          <button
            type="button"
            class="stage-arrow stage-arrow-prev"
            data-action="prev"
            data-series="${series.id}"
            aria-label="Previous frame in ${series.label}"
            ${activeFrame === 1 ? 'disabled' : ''}
          >
            &#8592;
          </button>

          <div class="stage-frame">
            <img
              class="stage-img"
              data-stage-img="${series.id}"
              src="${fullSrc(series.prefix, activeFrame)}"
              alt="${series.label}, Frame ${padFrame(activeFrame)}"
            />
          </div>

          <button
            type="button"
            class="stage-arrow stage-arrow-next"
            data-action="next"
            data-series="${series.id}"
            aria-label="Next frame in ${series.label}"
            ${activeFrame === FRAME_COUNT ? 'disabled' : ''}
          >
            &#8594;
          </button>
        </div>

        <div class="stage-action-bar">
          <button
            type="button"
            class="btn-boundary ${boundary === activeFrame ? 'is-set' : ''}"
            data-action="set-boundary"
            data-series="${series.id}"
            data-frame="${activeFrame}"
            aria-pressed="${boundary === activeFrame ? 'true' : 'false'}"
          >
            ${
              boundary === activeFrame
                ? `&#10003; Boundary Set: Frame ${padFrame(activeFrame)}`
                : `Mark Frame ${padFrame(activeFrame)} as Boundary`
            }
          </button>
          <div class="stage-zone-readout">
            ${formatZoneReadoutHtml(boundary)}
          </div>
        </div>

        <div class="spectrum-guide" aria-hidden="true">
          <span class="spectrum-label-left">01 · Original Camera Photo</span>
          <span class="spectrum-line"></span>
          <span class="spectrum-label-right">10 · Pure AI-Generated</span>
        </div>

        <div class="filmstrip-grid" role="list" aria-label="${series.label} thumbnails">
          ${Array.from({ length: FRAME_COUNT }, (_, i) => {
            const frame = i + 1;
            const zoneClass = getZoneClass(frame, boundary);
            const inspectedClass = frame === activeFrame ? 'is-inspected' : '';
            const boundaryClass = frame === boundary ? 'is-boundary' : '';
            return `
              <button
                type="button"
                role="listitem"
                class="thumb-card ${zoneClass} ${inspectedClass} ${boundaryClass}"
                data-action="select-frame"
                data-series="${series.id}"
                data-frame="${frame}"
                aria-label="${series.label}, Frame ${padFrame(frame)}${frame === boundary ? ' (Current Boundary)' : ''}"
                aria-current="${frame === activeFrame ? 'true' : 'false'}"
              >
                ${frame === boundary ? '<span class="thumb-boundary-tag">Cutoff</span>' : ''}
                <span class="thumb-img-wrap ${series.aspectClass}">
                  <img
                    src="${thumbSrc(series.prefix, frame)}"
                    alt="${series.label}, Frame ${padFrame(frame)}"
                    loading="lazy"
                  />
                </span>
                <span class="thumb-number">${padFrame(frame)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const gridHtml = `
      <div class="module-body">
        <div class="spectrum-guide" aria-hidden="true">
          <span class="spectrum-label-left">01 · Original Camera Photo</span>
          <span class="spectrum-line"></span>
          <span class="spectrum-label-right">10 · Pure AI-Generated</span>
        </div>

        <div class="contact-sheet-grid" role="list" aria-label="${series.label} contact sheet">
          ${Array.from({ length: FRAME_COUNT }, (_, i) => {
            const frame = i + 1;
            const zoneClass = getZoneClass(frame, boundary);
            const boundaryClass = frame === boundary ? 'is-boundary' : '';
            return `
              <article class="sheet-card ${zoneClass} ${boundaryClass}" role="listitem">
                <button
                  type="button"
                  class="sheet-img-btn ${series.aspectClass}"
                  data-action="inspect-from-grid"
                  data-series="${series.id}"
                  data-frame="${frame}"
                  aria-label="Inspect ${series.label}, Frame ${padFrame(frame)} in stage view"
                >
                  <img
                    src="${thumbSrc(series.prefix, frame)}"
                    alt="${series.label}, Frame ${padFrame(frame)}"
                    loading="lazy"
                  />
                </button>
                <div class="sheet-footer">
                  <span class="sheet-number">${padFrame(frame)}</span>
                  <div class="sheet-actions">
                    <button
                      type="button"
                      class="sheet-btn"
                      data-action="inspect-from-grid"
                      data-series="${series.id}"
                      data-frame="${frame}"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      class="sheet-btn sheet-btn-boundary ${boundary === frame ? 'is-active' : ''}"
                      data-action="set-boundary"
                      data-series="${series.id}"
                      data-frame="${frame}"
                      aria-pressed="${boundary === frame ? 'true' : 'false'}"
                    >
                      ${boundary === frame ? '&#10003; Cutoff' : 'Set'}
                    </button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;

    section.innerHTML = `
      <div class="module-topbar">
        <div class="module-topbar-left">
          <span class="module-index-badge">${series.code}</span>
          <div class="module-title-stack">
            <h2 id="series-title-${series.id}" class="series-title">${series.label}</h2>
            <span class="series-status-chip ${boundary !== null ? 'has-boundary' : ''}">
              <span class="status-pip" aria-hidden="true"></span>
              ${statusText}
            </span>
          </div>
        </div>
        <div class="view-toggle" role="group" aria-label="View mode for ${series.label}">
          <button
            type="button"
            class="view-toggle-btn ${isStage ? 'is-active' : ''}"
            data-action="set-view"
            data-series="${series.id}"
            data-view="stage"
            aria-pressed="${isStage ? 'true' : 'false'}"
          >
            Stage View
          </button>
          <button
            type="button"
            class="view-toggle-btn ${!isStage ? 'is-active' : ''}"
            data-action="set-view"
            data-series="${series.id}"
            data-view="grid"
            aria-pressed="${!isStage ? 'true' : 'false'}"
          >
            All 10 Grid
          </button>
        </div>
      </div>
      ${isStage ? stageHtml : gridHtml}
    `;

    if (focusSnapshot) {
      let targetEl = null;
      if (focusSnapshot.isSection) {
        targetEl = section;
      } else if (focusSnapshot.action === 'select-frame') {
        targetEl = section.querySelector(
          `[data-action="select-frame"][data-frame="${activeFrame}"]`
        );
      } else if (focusSnapshot.action === 'set-view' && focusSnapshot.view) {
        targetEl = section.querySelector(
          `[data-action="set-view"][data-view="${focusSnapshot.view}"]`
        );
      } else if (focusSnapshot.action === 'set-boundary' && !isStage && focusSnapshot.frame) {
        targetEl = section.querySelector(
          `[data-action="set-boundary"][data-frame="${focusSnapshot.frame}"]`
        );
      } else if (focusSnapshot.action === 'inspect-from-grid') {
        targetEl = section.querySelector('[data-action="set-boundary"]');
      } else if (focusSnapshot.action) {
        targetEl = section.querySelector(`[data-action="${focusSnapshot.action}"]`);
      }

      if (targetEl && !targetEl.disabled) {
        targetEl.focus({ preventScroll: true });
      } else {
        section.focus({ preventScroll: true });
      }
    }
  }

  function updateNav() {
    let count = 0;
    for (const series of SERIES_CONFIG) {
      const boundary = state.boundaries[series.id];
      const tab = document.querySelector(`[data-nav-series="${series.id}"]`);
      const valueEl = document.querySelector(`[data-nav-value="${series.id}"]`);
      if (boundary !== null) {
        count += 1;
        tab?.classList.add('is-selected');
        if (valueEl) valueEl.textContent = padFrame(boundary);
      } else {
        tab?.classList.remove('is-selected');
        if (valueEl) valueEl.textContent = '--';
      }
    }
    if (navProgressCount) {
      navProgressCount.textContent = String(count);
    }
  }

  function renderSummary() {
    const selectedValues = SERIES_CONFIG.map((s) => state.boundaries[s.id]).filter(
      (v) => v !== null
    );
    const allSelected = selectedValues.length === SERIES_CONFIG.length;
    if (resetAllBtn) {
      resetAllBtn.hidden = selectedValues.length === 0;
    }

    const avgText = allSelected
      ? `Average Boundary: Frame ${(
          selectedValues.reduce((acc, n) => acc + n, 0) / selectedValues.length
        ).toFixed(1)} of 10`
      : `${selectedValues.length} of ${SERIES_CONFIG.length} Series Selected`;

    const cardsHtml = SERIES_CONFIG.map((series) => {
      const boundary = state.boundaries[series.id];
      const isComplete = boundary !== null;
      return `
        <article class="summary-card ${isComplete ? 'is-complete' : ''}">
          <div class="summary-card-top">
            <span class="summary-card-series">${series.label}</span>
            <span class="summary-card-frame ${isComplete ? '' : 'is-empty'}">
              ${isComplete ? `Frame ${padFrame(boundary)} of 10` : 'Unselected'}
            </span>
          </div>
          <div class="summary-thumb-box">
            ${
              isComplete
                ? `<img src="${thumbSrc(series.prefix, boundary)}" alt="${series.label} boundary at Frame ${padFrame(boundary)}" />`
                : `<p class="summary-placeholder">Select your last accepted photograph in ${series.label}.</p>`
            }
          </div>
          <button
            type="button"
            class="summary-jump-btn"
            data-action="jump-series"
            data-series="${series.id}"
          >
            <span>${isComplete ? `Review ${series.label}` : `Go to ${series.label}`}</span>
            <span class="pill-arrow" aria-hidden="true">&gt;</span>
          </button>
        </article>
      `;
    }).join('');

    const rowsHtml = SERIES_CONFIG.map((series) => {
      const boundary = state.boundaries[series.id];
      const cells = Array.from({ length: FRAME_COUNT }, (_, i) => {
        const frame = i + 1;
        let cellClass = '';
        if (boundary !== null) {
          if (frame === boundary) {
            cellClass = 'is-cutoff';
          } else if (frame < boundary) {
            cellClass = 'is-photo';
          } else {
            cellClass = 'is-ai';
          }
        }
        return `<div class="spectrum-cell ${cellClass}">${padFrame(frame)}</div>`;
      }).join('');

      return `
        <div class="spectrum-row">
          <span class="spectrum-row-label">${series.label}</span>
          ${cells}
        </div>
      `;
    }).join('');

    summaryContent.innerHTML = `
      <div class="summary-cards">${cardsHtml}</div>
      <div class="spectrum-chart">
        <div class="spectrum-chart-head">
          <h3 class="spectrum-chart-title">Boundary Alignment Matrix (01–10)</h3>
          <span class="spectrum-average">${avgText}</span>
        </div>
        <div class="spectrum-rows">${rowsHtml}</div>
      </div>
    `;
  }

  function startCompare(seriesId) {
    const series = SERIES_CONFIG.find((s) => s.id === seriesId);
    if (!series) return;
    const modState = state.modules[seriesId];
    if (modState.viewMode !== 'stage' || modState.activeFrame === 1) return;

    const img = document.querySelector(`[data-stage-img="${seriesId}"]`);
    const frameNum = document.querySelector(`[data-stage-frame-num="${seriesId}"]`);
    const compareTag = document.querySelector(`[data-stage-compare-tag="${seriesId}"]`);
    const btn = document.querySelector(`[data-action="compare"][data-series="${seriesId}"]`);
    if (!img) return;

    state.comparingSeriesId = seriesId;
    img.src = fullSrc(series.prefix, 1);
    img.alt = `${series.label}, Frame 01 (Comparison)`;
    if (frameNum) frameNum.textContent = '01';
    if (compareTag) compareTag.hidden = false;
    btn?.classList.add('is-comparing');
  }

  function stopCompare() {
    const seriesId = state.comparingSeriesId;
    if (seriesId === null) return;
    state.comparingSeriesId = null;

    const series = SERIES_CONFIG.find((s) => s.id === seriesId);
    if (!series) return;
    const activeFrame = state.modules[seriesId].activeFrame;

    const img = document.querySelector(`[data-stage-img="${seriesId}"]`);
    const frameNum = document.querySelector(`[data-stage-frame-num="${seriesId}"]`);
    const compareTag = document.querySelector(`[data-stage-compare-tag="${seriesId}"]`);
    const btn = document.querySelector(`[data-action="compare"][data-series="${seriesId}"]`);

    if (img) {
      img.src = fullSrc(series.prefix, activeFrame);
      img.alt = `${series.label}, Frame ${padFrame(activeFrame)}`;
    }
    if (frameNum) frameNum.textContent = padFrame(activeFrame);
    if (compareTag) compareTag.hidden = true;
    btn?.classList.remove('is-comparing');
  }

  function setBoundary(seriesId, frame) {
    const current = state.boundaries[seriesId];
    state.boundaries[seriesId] = current === frame ? null : frame;
    saveBoundaries(state.boundaries);
    const series = SERIES_CONFIG.find((s) => s.id === seriesId);
    if (series) renderModule(series);
    updateNav();
    renderSummary();
  }

  function setActiveFrame(seriesId, frame) {
    const clamped = Math.max(1, Math.min(FRAME_COUNT, frame));
    state.modules[seriesId].activeFrame = clamped;
    const series = SERIES_CONFIG.find((s) => s.id === seriesId);
    if (series) renderModule(series);
  }

  function handleActionClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.dataset.action;
    const seriesId = Number(target.dataset.series);
    const series = SERIES_CONFIG.find((s) => s.id === seriesId);

    switch (action) {
      case 'select-frame': {
        const frame = Number(target.dataset.frame);
        setActiveFrame(seriesId, frame);
        break;
      }
      case 'prev': {
        const current = state.modules[seriesId].activeFrame;
        setActiveFrame(seriesId, current - 1);
        break;
      }
      case 'next': {
        const current = state.modules[seriesId].activeFrame;
        setActiveFrame(seriesId, current + 1);
        break;
      }
      case 'set-boundary': {
        const frame = Number(target.dataset.frame);
        setBoundary(seriesId, frame);
        break;
      }
      case 'set-view': {
        const view = target.dataset.view;
        if (view === 'stage' || view === 'grid') {
          state.modules[seriesId].viewMode = view;
          if (series) renderModule(series);
        }
        break;
      }
      case 'inspect-from-grid': {
        const frame = Number(target.dataset.frame);
        state.modules[seriesId].activeFrame = frame;
        state.modules[seriesId].viewMode = 'stage';
        if (series) renderModule(series);
        break;
      }
      case 'jump-series': {
        const section = document.getElementById(`series-${seriesId}`);
        if (section) {
          const boundary = state.boundaries[seriesId];
          if (boundary !== null) {
            state.modules[seriesId].activeFrame = boundary;
            state.modules[seriesId].viewMode = 'stage';
            if (series) renderModule(series);
          }
          section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        break;
      }
      default:
        break;
    }
  }

  seriesContainer.addEventListener('click', handleActionClick);
  summaryContent.addEventListener('click', handleActionClick);

  seriesContainer.addEventListener('pointerdown', (event) => {
    const compareBtn = event.target.closest('[data-action="compare"]');
    if (!compareBtn || compareBtn.disabled) return;
    event.preventDefault();
    startCompare(Number(compareBtn.dataset.series));
  });

  seriesContainer.addEventListener('pointerover', (event) => {
    const thumb = event.target.closest('[data-frame][data-series]');
    if (!thumb) return;
    const seriesId = Number(thumb.dataset.series);
    const frame = Number(thumb.dataset.frame);
    const series = SERIES_CONFIG.find((s) => s.id === seriesId);
    if (series && frame) {
      preloadImage(fullSrc(series.prefix, frame));
    }
  });

  window.addEventListener('pointerup', stopCompare);
  window.addEventListener('pointercancel', stopCompare);
  window.addEventListener('blur', stopCompare);

  seriesContainer.addEventListener('keydown', (event) => {
    const moduleEl = event.target.closest('.series-module');
    if (!moduleEl) return;
    const seriesId = Number(moduleEl.id.replace('series-', ''));
    const modState = state.modules[seriesId];
    if (!modState || modState.viewMode !== 'stage') return;

    if (event.key === 'ArrowLeft') {
      if (modState.activeFrame > 1) {
        event.preventDefault();
        setActiveFrame(seriesId, modState.activeFrame - 1);
      }
    } else if (event.key === 'ArrowRight') {
      if (modState.activeFrame < FRAME_COUNT) {
        event.preventDefault();
        setActiveFrame(seriesId, modState.activeFrame + 1);
      }
    } else if ((event.key === 'c' || event.key === 'C') && !event.repeat) {
      startCompare(seriesId);
    }
  });

  seriesContainer.addEventListener('keyup', (event) => {
    if (event.key === 'c' || event.key === 'C') {
      stopCompare();
    }
  });

  resetAllBtn?.addEventListener('click', () => {
    state.boundaries = { 1: null, 2: null, 3: null };
    saveBoundaries(state.boundaries);
    for (const series of SERIES_CONFIG) {
      renderModule(series);
    }
    updateNav();
    renderSummary();
  });

  for (const series of SERIES_CONFIG) {
    renderModule(series);
  }
  updateNav();
  renderSummary();
})();
