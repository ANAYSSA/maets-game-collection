import { initAmbientPixels } from '/ambient.js';

const grid = document.querySelector('#game-grid');
const gridMessage = document.querySelector('#grid-message');
const resultCount = document.querySelector('#result-count');
const summary = document.querySelector('#summary');
const statTotal = document.querySelector('#stat-total');
const statHours = document.querySelector('#stat-hours');
const statCompleted = document.querySelector('#stat-completed');
const statRating = document.querySelector('#stat-rating');
const nowPlayingSection = document.querySelector('#now-playing-section');
const nowPlayingList = document.querySelector('#now-playing');
const platformTabs = document.querySelector('#platform-tabs');
const favoriteFilter = document.querySelector('#favorite-filter');
const searchInput = document.querySelector('#search-input');
const searchClear = document.querySelector('#search-clear');
const genreFilter = document.querySelector('#genre-filter');
const statusFilter = document.querySelector('#status-filter');
const sortFilter = document.querySelector('#sort-filter');
const filtersReset = document.querySelector('#filters-reset');
const themeToggle = document.querySelector('#theme-toggle');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const detailsDialog = document.querySelector('#details-dialog');
const detailsBody = document.querySelector('#details-body');
const openPickerButton = document.querySelector('#open-picker');
const pickerDialog = document.querySelector('#picker-dialog');
const pickerSub = document.querySelector('#picker-sub');
const pickerStage = document.querySelector('#picker-stage');
const pickerActions = document.querySelector('#picker-actions');
const addDialog = document.querySelector('#add-dialog');
const addForm = document.querySelector('#add-form');
const formError = document.querySelector('#form-error');
const addSubmit = document.querySelector('#add-submit');
const toast = document.querySelector('#toast');

const filters = { q: '', platform: '', genre: '', status: '', favorite: '', sort: 'newest' };
let collectionGames = [];
let totalGames = 0;
let lastPickedId = null;
let searchTimer;
let rollTimer;
let libraryController;

const THEME_STORAGE_KEY = 'maets-theme';
const THEME_BG = { dark: '#0C0D10', light: '#F4EEE2' };
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const systemLightQuery = window.matchMedia('(prefers-color-scheme: light)');

const STATUS_LABELS = {
  playing: 'Playing',
  completed: 'Completed',
  backlog: 'Backlog',
  dropped: 'Dropped',
};

const GEM_ICON = `<svg class="gem" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M8 1.5l5.6 3.25v6.5L8 14.5l-5.6-3.25v-6.5z"/>
  <path d="M8 1.5v4.2m0 4.6v4.2M2.4 4.75l3.6 2.1m4 2.3l3.6 2.1M13.6 4.75L10 6.85m-4 2.3l-3.6 2.1" class="gem-facets"/>
</svg>`;

function readStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
}

function applyTheme(theme, persist = false) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', THEME_BG[theme]);
  }
  const nextLabel = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
  themeToggle.setAttribute('aria-label', nextLabel);
  themeToggle.setAttribute('title', nextLabel);
  if (persist) {
    saveTheme(theme);
  }
  window.dispatchEvent(new CustomEvent('maets:themechange', { detail: { theme } }));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatHours(hours) {
  return `${Number(hours).toLocaleString('en-US')} h`;
}

function sortNewestFirst(games) {
  return [...games].sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
}

async function fetchGames(params = {}, signal) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }

  const response = await fetch(`/api/games?${query}`, { signal });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Server responded with ${response.status}`);
  }
  return response.json();
}

function coverMarkup(game, className) {
  if (!game.cover) {
    return fallbackCover(game, className);
  }
  return `<img class="${className}" src="${escapeHtml(game.cover)}" alt="" width="400" height="600" loading="lazy" data-title="${escapeHtml(game.title)}">`;
}

function fallbackCover(game, className) {
  return `<span class="${className} cover-fallback">${escapeHtml(game.title)}</span>`;
}

// Broken cover links get swapped for a text cover instead of the browser's broken image icon.
function handleBrokenCovers(container) {
  container.querySelectorAll('img[data-title]').forEach((img) => {
    img.addEventListener('error', () => {
      img.outerHTML = fallbackCover({ title: img.dataset.title }, img.className);
    }, { once: true });
  });
}

function gameCard(game) {
  const rating = game.rating === null ? '' : `<span class="rating">${game.rating}<small>/10</small></span>`;

  return `
    <li>
      <button class="game-card" type="button" data-id="${escapeHtml(game.id)}">
        <span class="cover-frame">
          ${coverMarkup(game, 'cover')}
          ${game.favorite ? `<span class="fav-badge" title="Favorite">${GEM_ICON}<span class="visually-hidden">Favorite</span></span>` : ''}
        </span>
        <span class="card-title">${escapeHtml(game.title)}</span>
        <span class="card-meta">${escapeHtml(game.platform)}, ${formatHours(game.hoursPlayed)}</span>
        <span class="card-foot">
          <span class="status status-${escapeHtml(game.status)}">${STATUS_LABELS[game.status] || escapeHtml(game.status)}</span>
          ${rating}
        </span>
      </button>
    </li>`;
}

function nowPlayingCard(game) {
  return `
    <li>
      <button class="np-card" type="button" data-id="${escapeHtml(game.id)}">
        ${coverMarkup(game, 'np-cover')}
        <span class="np-text">
          <span class="np-title">${escapeHtml(game.title)}</span>
          <span class="np-meta">${escapeHtml(game.developer)}</span>
          <span class="np-hours"><strong>${formatHours(game.hoursPlayed)}</strong> on ${escapeHtml(game.platform)}</span>
        </span>
      </button>
    </li>`;
}

function renderSummary(games) {
  const completed = games.filter((game) => game.status === 'completed').length;
  const hours = games.reduce((sum, game) => sum + game.hoursPlayed, 0);
  const rated = games.filter((game) => game.rating !== null);
  const avg = rated.length > 0
    ? (rated.reduce((sum, game) => sum + game.rating, 0) / rated.length).toFixed(1)
    : null;

  statTotal.textContent = String(games.length);
  statHours.textContent = formatHours(Math.round(hours * 10) / 10);
  statCompleted.textContent = String(completed);
  statRating.textContent = avg === null ? '—' : `${avg} / 10`;
  summary.textContent = `Shared team catalog across PC and consoles.`;
}

function renderNowPlaying(games) {
  const playing = sortNewestFirst(games.filter((game) => game.status === 'playing'));
  nowPlayingSection.hidden = playing.length === 0;
  nowPlayingList.innerHTML = playing.map(nowPlayingCard).join('');
  handleBrokenCovers(nowPlayingList);
}

function renderGenreOptions(games) {
  const genres = [...new Set(games.flatMap((game) => game.genres))].sort();
  const current = genreFilter.value;

  genreFilter.innerHTML = '<option value="">Any</option>' +
    genres.map((genre) => `<option>${escapeHtml(genre)}</option>`).join('');
  genreFilter.value = genres.includes(current) ? current : '';
}

function renderGrid(games) {
  grid.innerHTML = games.map(gameCard).join('');
  handleBrokenCovers(grid);
  resultCount.textContent = games.length === totalGames
    ? `${totalGames} games`
    : `${games.length} of ${totalGames} games`;

  if (games.length === 0) {
    showGridMessage('No games match these filters.', 'Clear filters', clearFilters);
  } else {
    gridMessage.hidden = true;
  }
}

function showGridMessage(text, actionLabel, onAction) {
  gridMessage.innerHTML = `<p>${escapeHtml(text)}</p><button class="btn btn-ghost" type="button">${escapeHtml(actionLabel)}</button>`;
  gridMessage.querySelector('button').addEventListener('click', onAction);
  gridMessage.hidden = false;
}

async function loadCollection() {
  try {
    const allGames = await fetchGames();
    collectionGames = allGames;
    totalGames = allGames.length;
    renderSummary(allGames);
    renderNowPlaying(allGames);
    renderGenreOptions(allGames);
    await loadLibrary();
  } catch (err) {
    summary.textContent = 'The collection could not be loaded.';
    statTotal.textContent = '—';
    statHours.textContent = '—';
    statCompleted.textContent = '—';
    statRating.textContent = '—';
    grid.innerHTML = '';
    showGridMessage(`${err.message}. Check that the server is running.`, 'Try again', loadCollection);
  }
}

function updateResetButton() {
  const active = Boolean(
    filters.q ||
    filters.platform ||
    filters.genre ||
    filters.status ||
    filters.favorite ||
    filters.sort !== 'newest'
  );
  filtersReset.hidden = !active;
}

async function loadLibrary() {
  updateResetButton();
  libraryController?.abort();
  const controller = new AbortController();
  libraryController = controller;
  grid.setAttribute('aria-busy', 'true');
  try {
    renderGrid(await fetchGames(filters, controller.signal));
  } catch (err) {
    if (err.name === 'AbortError') return;
    grid.innerHTML = '';
    showGridMessage(`${err.message}.`, 'Try again', loadLibrary);
  } finally {
    if (libraryController === controller) {
      grid.removeAttribute('aria-busy');
    }
  }
}

function clearFilters() {
  clearTimeout(searchTimer);
  filters.q = '';
  filters.platform = '';
  filters.genre = '';
  filters.status = '';
  filters.favorite = '';
  filters.sort = 'newest';
  searchInput.value = '';
  searchClear.hidden = true;
  genreFilter.value = '';
  statusFilter.value = '';
  sortFilter.value = 'newest';
  favoriteFilter.setAttribute('aria-pressed', 'false');
  updatePlatformTabs();
  loadLibrary();
}

function updatePlatformTabs() {
  platformTabs.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.platform === filters.platform));
  });
}

function renderPickerCard(game, stateClass) {
  pickerStage.innerHTML = `
    <div class="picker-card ${stateClass}">
      ${coverMarkup(game, 'picker-cover')}
      <div class="picker-meta">
        <p class="picker-game-title">${escapeHtml(game.title)}</p>
        <p class="picker-game-dev">${escapeHtml(game.developer)}, ${game.releaseYear}</p>
        <span class="status status-${escapeHtml(game.status)}">${escapeHtml(game.platform)}</span>
        <ul class="picker-tags">
          ${game.genres.map((genre) => `<li>${escapeHtml(genre)}</li>`).join('')}
        </ul>
      </div>
    </div>`;
  handleBrokenCovers(pickerStage);
}

function renderPickerEmpty() {
  pickerSub.textContent = 'No unplayed backlog games are available right now.';
  pickerStage.innerHTML = `
    <div class="picker-empty">
      <p>Add a game with status Backlog to let Maets pick what to start next.</p>
    </div>`;
  pickerActions.innerHTML = `
    <button class="btn btn-ghost" type="button" data-close>Close</button>
    <button class="btn btn-primary" type="button" id="picker-add">Add a game</button>`;
  pickerActions.querySelector('#picker-add').addEventListener('click', () => {
    pickerDialog.close();
    formError.hidden = true;
    addDialog.showModal();
  });
}

function pickRandomBacklogGame(backlog) {
  if (backlog.length === 1) return backlog[0];
  const pool = backlog.filter((game) => game.id !== lastPickedId);
  return pool[Math.floor(Math.random() * pool.length)];
}

function startBacklogRoll() {
  clearTimeout(rollTimer);
  const backlog = collectionGames.filter((game) => game.status === 'backlog');

  if (backlog.length === 0) {
    renderPickerEmpty();
    return;
  }

  const chosen = pickRandomBacklogGame(backlog);
  lastPickedId = chosen.id;

  const finishPick = () => {
    pickerSub.textContent = backlog.length === 1
      ? 'Only one game is in your backlog right now.'
      : `Picked from ${backlog.length} games in your backlog.`;
    renderPickerCard(chosen, 'is-picked');
    pickerActions.innerHTML = `
      <button class="btn btn-ghost" type="button" id="picker-reroll"${backlog.length < 2 ? ' disabled' : ''}>Pick another</button>
      <button class="btn btn-primary" type="button" id="picker-open">View details</button>`;
    pickerActions.querySelector('#picker-reroll').addEventListener('click', startBacklogRoll);
    pickerActions.querySelector('#picker-open').addEventListener('click', () => {
      pickerDialog.close();
      openDetails(chosen.id);
    });
  };

  if (reducedMotionQuery.matches || backlog.length === 1) {
    finishPick();
    return;
  }

  pickerSub.textContent = `Choosing from ${backlog.length} games in your backlog…`;
  pickerActions.innerHTML = `
    <button class="btn btn-ghost" type="button" disabled>Pick another</button>
    <button class="btn btn-primary" type="button" disabled>Choosing…</button>`;

  const delays = [60, 70, 85, 100, 120, 145, 175, 210];
  let step = 0;

  const tick = () => {
    const sample = backlog[Math.floor(Math.random() * backlog.length)];
    renderPickerCard(sample, 'is-rolling');

    if (step >= delays.length) {
      finishPick();
      return;
    }
    rollTimer = setTimeout(tick, delays[step]);
    step += 1;
  };

  tick();
}

async function openDetails(id) {
  detailsBody.innerHTML = '<p class="details-loading">Loading…</p>';
  detailsDialog.showModal();
  detailsDialog.focus({ preventScroll: true });

  let response;
  let data;
  try {
    response = await fetch(`/api/games/${encodeURIComponent(id)}`);
    data = await response.json();
  } catch {
    detailsBody.innerHTML = '<p class="details-loading">Could not reach the server.</p>';
    return;
  }

  if (!response.ok) {
    detailsBody.innerHTML = `<p class="details-loading">${escapeHtml(data.error)}</p>`;
    return;
  }

  const added = new Date(data.addedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  detailsBody.innerHTML = `
    <div class="details">
      ${coverMarkup(data, 'details-cover')}
      <div class="details-info">
        <h2 id="details-title">${escapeHtml(data.title)}</h2>
        <p class="details-sub">${escapeHtml(data.developer)}, ${data.releaseYear}</p>
        <dl class="details-list">
          <div><dt>Platform</dt><dd>${escapeHtml(data.platform)}</dd></div>
          <div><dt>Status</dt><dd class="status status-${escapeHtml(data.status)}">${STATUS_LABELS[data.status] || escapeHtml(data.status)}</dd></div>
          <div><dt>Played</dt><dd>${formatHours(data.hoursPlayed)}</dd></div>
          <div><dt>Rating</dt><dd>${data.rating === null ? 'Not rated' : `${data.rating} out of 10`}</dd></div>
          <div><dt>Added</dt><dd>${added}</dd></div>
          <div><dt>Favorite</dt><dd>${data.favorite ? `${GEM_ICON} Yes` : 'No'}</dd></div>
        </dl>
        <ul class="genre-list">
          ${data.genres.map((genre) => `<li>${escapeHtml(genre)}</li>`).join('')}
        </ul>
      </div>
    </div>`;
  handleBrokenCovers(detailsBody);
}

function readForm() {
  const form = new FormData(addForm);
  const toNumber = (value) => (value.trim() === '' ? undefined : Number(value));

  return {
    title: form.get('title'),
    developer: form.get('developer'),
    releaseYear: toNumber(form.get('releaseYear')),
    platform: form.get('platform'),
    genres: form.get('genres').split(',').map((genre) => genre.trim()).filter(Boolean),
    status: form.get('status'),
    hoursPlayed: toNumber(form.get('hoursPlayed')),
    rating: form.get('rating') ? Number(form.get('rating')) : null,
    cover: form.get('cover').trim() || undefined,
    favorite: form.get('favorite') === 'on',
  };
}

async function submitGame(event) {
  event.preventDefault();
  formError.hidden = true;
  addSubmit.disabled = true;
  addSubmit.textContent = 'Saving…';

  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readForm()),
    });
    const data = await response.json();

    if (!response.ok) {
      formError.textContent = data.error;
      formError.hidden = false;
      return;
    }

    addForm.reset();
    addDialog.close();
    showToast(`${data.title} was added to the collection.`);
    await loadCollection();
  } catch {
    formError.textContent = 'Could not reach the server. Check that it is running and try again.';
    formError.hidden = false;
  } finally {
    addSubmit.disabled = false;
    addSubmit.textContent = 'Add to collection';
  }
}

let toastTimer;
function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
initAmbientPixels(document.querySelector('#ambient-pixels'));

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  applyTheme(current === 'light' ? 'dark' : 'light', true);
});

systemLightQuery.addEventListener('change', (event) => {
  if (!readStoredTheme()) {
    applyTheme(event.matches ? 'light' : 'dark');
  }
});

platformTabs.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  filters.platform = button.dataset.platform;
  updatePlatformTabs();
  loadLibrary();
});

favoriteFilter.addEventListener('click', () => {
  const active = favoriteFilter.getAttribute('aria-pressed') === 'true';
  const next = !active;
  favoriteFilter.setAttribute('aria-pressed', String(next));
  filters.favorite = next ? 'true' : '';
  loadLibrary();
});

searchInput.addEventListener('input', () => {
  searchClear.hidden = searchInput.value === '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    filters.q = searchInput.value.trim();
    loadLibrary();
  }, 180);
});

searchClear.addEventListener('click', () => {
  clearTimeout(searchTimer);
  searchInput.value = '';
  searchClear.hidden = true;
  filters.q = '';
  searchInput.focus();
  loadLibrary();
});

genreFilter.addEventListener('change', () => {
  filters.genre = genreFilter.value;
  loadLibrary();
});

statusFilter.addEventListener('change', () => {
  filters.status = statusFilter.value;
  loadLibrary();
});

sortFilter.addEventListener('change', () => {
  filters.sort = sortFilter.value;
  loadLibrary();
});

filtersReset.addEventListener('click', clearFilters);

openPickerButton.addEventListener('click', () => {
  pickerDialog.showModal();
  pickerDialog.focus({ preventScroll: true });
  startBacklogRoll();
});

pickerDialog.addEventListener('close', () => {
  clearTimeout(rollTimer);
});

document.addEventListener('click', (event) => {
  const card = event.target.closest('[data-id]');
  if (card) openDetails(card.dataset.id);

  const closeButton = event.target.closest('[data-close]');
  if (closeButton) closeButton.closest('dialog').close();
});

document.querySelector('#open-add').addEventListener('click', () => {
  formError.hidden = true;
  addDialog.showModal();
  addForm.elements.title.focus();
});

addForm.addEventListener('submit', submitGame);

loadCollection();
