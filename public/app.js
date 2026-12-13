const grid = document.querySelector('#game-grid');
const gridMessage = document.querySelector('#grid-message');
const resultCount = document.querySelector('#result-count');
const summary = document.querySelector('#summary');
const nowPlayingSection = document.querySelector('#now-playing-section');
const nowPlayingList = document.querySelector('#now-playing');
const platformTabs = document.querySelector('#platform-tabs');
const searchInput = document.querySelector('#search-input');
const searchClear = document.querySelector('#search-clear');
const genreFilter = document.querySelector('#genre-filter');
const statusFilter = document.querySelector('#status-filter');
const detailsDialog = document.querySelector('#details-dialog');
const detailsBody = document.querySelector('#details-body');
const addDialog = document.querySelector('#add-dialog');
const addForm = document.querySelector('#add-form');
const formError = document.querySelector('#form-error');
const addSubmit = document.querySelector('#add-submit');
const toast = document.querySelector('#toast');

const filters = { q: '', platform: '', genre: '', status: '' };
let totalGames = 0;
let searchTimer;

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

async function fetchGames(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }

  const response = await fetch(`/api/games?${query}`);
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
  const finished = games.filter((game) => game.status === 'completed').length;
  const hours = games.reduce((sum, game) => sum + game.hoursPlayed, 0);
  summary.textContent = `${games.length} games, ${finished} finished, ${hours.toLocaleString('en-US')} hours played.`;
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
  grid.innerHTML = sortNewestFirst(games).map(gameCard).join('');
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
    totalGames = allGames.length;
    renderSummary(allGames);
    renderNowPlaying(allGames);
    renderGenreOptions(allGames);
    await loadLibrary();
  } catch (err) {
    summary.textContent = 'The collection could not be loaded.';
    grid.innerHTML = '';
    showGridMessage(`${err.message}. Check that the server is running.`, 'Try again', loadCollection);
  }
}

async function loadLibrary() {
  grid.setAttribute('aria-busy', 'true');
  try {
    renderGrid(await fetchGames(filters));
  } catch (err) {
    grid.innerHTML = '';
    showGridMessage(`${err.message}.`, 'Try again', loadLibrary);
  } finally {
    grid.removeAttribute('aria-busy');
  }
}

function clearFilters() {
  clearTimeout(searchTimer);
  filters.q = '';
  filters.platform = '';
  filters.genre = '';
  filters.status = '';
  searchInput.value = '';
  searchClear.hidden = true;
  genreFilter.value = '';
  statusFilter.value = '';
  updatePlatformTabs();
  loadLibrary();
}

function updatePlatformTabs() {
  platformTabs.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.platform === filters.platform));
  });
}

async function openDetails(id) {
  detailsBody.innerHTML = '<p class="details-loading">Loading…</p>';
  detailsDialog.showModal();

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

platformTabs.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  filters.platform = button.dataset.platform;
  updatePlatformTabs();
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

document.addEventListener('click', (event) => {
  const card = event.target.closest('[data-id]');
  if (card) openDetails(card.dataset.id);

  const closeButton = event.target.closest('[data-close]');
  if (closeButton) closeButton.closest('dialog').close();
});

document.querySelector('#open-add').addEventListener('click', () => {
  formError.hidden = true;
  addDialog.showModal();
});

addForm.addEventListener('submit', submitGame);

loadCollection();
