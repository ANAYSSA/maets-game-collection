import { initAmbientPixels } from '/ambient.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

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
const librarySection = document.querySelector('#library');
const platformTabs = document.querySelector('#platform-tabs');
const searchInput = document.querySelector('#search-input');
const searchClear = document.querySelector('#search-clear');
const genreFilter = document.querySelector('#genre-filter');
const statusFilter = document.querySelector('#status-filter');
const sortFilter = document.querySelector('#sort-filter');
const orderFilter = document.querySelector('#order-filter');
const filtersReset = document.querySelector('#filters-reset');
const paginationBar = document.querySelector('#pagination-bar');
const limitFilter = document.querySelector('#limit-filter');
const paginationRange = document.querySelector('#pagination-range');
const pagePrev = document.querySelector('#page-prev');
const pageInfo = document.querySelector('#page-info');
const pageNext = document.querySelector('#page-next');

const detailsDialog = document.querySelector('#details-dialog');
const detailsBody = document.querySelector('#details-body');
const openPickerButton = document.querySelector('#open-picker');
const pickerDialog = document.querySelector('#picker-dialog');
const pickerSub = document.querySelector('#picker-sub');
const pickerStage = document.querySelector('#picker-stage');
const pickerActions = document.querySelector('#picker-actions');

const addDialog = document.querySelector('#add-dialog');
const addTitle = document.querySelector('#add-title');
const addForm = document.querySelector('#add-form');
const formError = document.querySelector('#form-error');
const addSubmit = document.querySelector('#add-submit');

const deleteDialog = document.querySelector('#delete-dialog');
const deleteMessage = document.querySelector('#delete-message');
const deleteError = document.querySelector('#delete-error');
const confirmDeleteButton = document.querySelector('#confirm-delete');

const toast = document.querySelector('#toast');

const queryState = {
  search: '',
  platform: '',
  genre: '',
  status: '',
  sort: 'addedAt',
  order: 'desc',
  page: 1,
  limit: 8,
};

let totalCollectionGames = 0;
let backlogGames = [];
let lastPickedId = null;
let editingGameId = null;
let pendingDeleteGame = null;
let searchTimer;
let rollTimer;
let toastTimer;
let libraryController;

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointerQuery = window.matchMedia('(pointer: fine)');

const STATUS_LABELS = {
  playing: 'Playing',
  completed: 'Completed',
  backlog: 'Backlog',
  dropped: 'Dropped',
};

function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.id) node.id = options.id;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value !== undefined && value !== null) {
        node.setAttribute(key, String(value));
      }
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
  }
  return node;
}

function createGemIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'gem');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');

  const outer = document.createElementNS(SVG_NS, 'path');
  outer.setAttribute('d', 'M8 1.5l5.6 3.25v6.5L8 14.5l-5.6-3.25v-6.5z');

  const facets = document.createElementNS(SVG_NS, 'path');
  facets.setAttribute('class', 'gem-facets');
  facets.setAttribute('d', 'M8 1.5v4.2m0 4.6v4.2M2.4 4.75l3.6 2.1m4 2.3l3.6 2.1M13.6 4.75L10 6.85m-4 2.3l-3.6 2.1');

  svg.append(outer, facets);
  return svg;
}

function formatHours(hours) {
  return `${Number(hours).toLocaleString('en-US')} h`;
}

function createFallbackCover(title, className) {
  return el('span', { className: `${className} cover-fallback`, text: title });
}

function createCoverElement(game, className) {
  if (!game.cover) {
    return createFallbackCover(game.title, className);
  }

  const img = el('img', {
    className,
    attrs: {
      src: game.cover,
      alt: '',
      width: '400',
      height: '600',
      loading: 'lazy',
    },
  });

  img.addEventListener(
    'error',
    () => {
      img.replaceWith(createFallbackCover(game.title, className));
    },
    { once: true }
  );

  return img;
}

function hasActiveFilters() {
  return Boolean(
    queryState.search ||
    queryState.platform ||
    queryState.genre ||
    queryState.status ||
    queryState.sort !== 'addedAt' ||
    queryState.order !== 'desc'
  );
}

function updateResetButton() {
  filtersReset.hidden = !hasActiveFilters();
}

function updatePlatformTabs() {
  platformTabs.querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.platform === queryState.platform));
  });
}

function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 4000);
}

function renderErrorBox(container, headline, data) {
  container.replaceChildren();
  container.append(el('p', { className: 'form-error-title', text: headline }));

  if (Array.isArray(data?.details) && data.details.length > 0) {
    const list = el('ul', { className: 'form-error-list' });
    for (const item of data.details) {
      list.append(el('li', { text: `${item.field}: ${item.message}` }));
    }
    container.append(list);
  } else if (data?.message || data?.error) {
    container.append(el('p', { text: data.message || data.error }));
  }

  container.hidden = false;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  if (response.status === 204) {
    return null;
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || payload.error || `Server responded with ${response.status}`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

function buildGamesQuery() {
  const params = new URLSearchParams();
  if (queryState.search) params.set('search', queryState.search);
  if (queryState.platform) params.set('platform', queryState.platform);
  if (queryState.genre) params.set('genre', queryState.genre);
  if (queryState.status) params.set('status', queryState.status);
  params.set('sort', queryState.sort);
  params.set('order', queryState.order);
  params.set('page', String(queryState.page));
  params.set('limit', String(queryState.limit));
  return params.toString();
}

function createGameCard(game) {
  const coverFrame = el('span', { className: 'cover-frame' }, [createCoverElement(game, 'cover')]);

  if (game.favorite) {
    const favBadge = el('span', { className: 'fav-badge', attrs: { title: 'Favorite' } }, [
      createGemIcon(),
      el('span', { className: 'visually-hidden', text: 'Favorite' }),
    ]);
    coverFrame.append(favBadge);
  }

  const foot = el('span', { className: 'card-foot' }, [
    el('span', {
      className: `status status-${game.status}`,
      text: STATUS_LABELS[game.status] || game.status,
    }),
  ]);

  if (game.rating !== null) {
    const ratingEl = el('span', { className: 'rating' }, [
      String(game.rating),
      el('small', { text: '/10' }),
    ]);
    foot.append(ratingEl);
  }

  const button = el(
    'button',
    {
      className: 'game-card',
      attrs: { type: 'button', 'data-id': game.id },
    },
    [
      coverFrame,
      el('span', { className: 'card-title', text: game.title }),
      el('span', { className: 'card-meta', text: `${game.platform}, ${formatHours(game.hoursPlayed)}` }),
      foot,
    ]
  );

  return el('li', {}, [button]);
}

function createNowPlayingCard(game) {
  const hoursLine = el('span', { className: 'np-hours' }, [
    el('strong', { text: formatHours(game.hoursPlayed) }),
    ` on ${game.platform}`,
  ]);

  const textCol = el('span', { className: 'np-text' }, [
    el('span', { className: 'np-title', text: game.title }),
    el('span', { className: 'np-meta', text: game.developer }),
    hoursLine,
  ]);

  const button = el(
    'button',
    {
      className: 'np-card',
      attrs: { type: 'button', 'data-id': game.id },
    },
    [createCoverElement(game, 'np-cover'), textCol]
  );

  return el('li', {}, [button]);
}

function showGridMessage(text, actionLabel, onAction) {
  const button = el('button', { className: 'btn btn-ghost', attrs: { type: 'button' }, text: actionLabel });
  button.addEventListener('click', onAction);
  gridMessage.replaceChildren(el('p', { text }), button);
  gridMessage.hidden = false;
}

function renderStats(stats) {
  totalCollectionGames = stats.totalGames;
  backlogGames = stats.backlog;

  statTotal.textContent = String(stats.totalGames);
  statHours.textContent = formatHours(stats.totalHours);
  statCompleted.textContent = String(stats.completedGames);
  statRating.textContent = stats.averageRating === null ? '—' : `${stats.averageRating} / 10`;
  summary.textContent = 'Shared team catalog across PC and consoles.';

  nowPlayingSection.hidden = stats.nowPlaying.length === 0;
  nowPlayingList.replaceChildren(...stats.nowPlaying.map(createNowPlayingCard));

  const currentGenre = queryState.genre;
  const options = [el('option', { attrs: { value: '' }, text: 'Any' })];
  for (const genre of stats.genres) {
    options.push(el('option', { attrs: { value: genre }, text: genre }));
  }
  genreFilter.replaceChildren(...options);
  genreFilter.value = stats.genres.includes(currentGenre) ? currentGenre : '';
}

function renderPagination(pagination) {
  if (pagination.totalItems === 0) {
    paginationBar.hidden = true;
    return;
  }

  const start = (pagination.page - 1) * pagination.limit + 1;
  const end = Math.min(pagination.page * pagination.limit, pagination.totalItems);
  paginationRange.textContent = `Showing ${start}–${end} of ${pagination.totalItems}`;
  pageInfo.textContent = `Page ${pagination.page} of ${pagination.totalPages}`;
  pagePrev.disabled = pagination.page <= 1;
  pageNext.disabled = pagination.page >= pagination.totalPages;
  paginationBar.hidden = false;
}

function renderGrid(result) {
  const { data, pagination } = result;
  grid.replaceChildren(...data.map(createGameCard));

  resultCount.textContent =
    pagination.totalItems === totalCollectionGames
      ? `${totalCollectionGames} games`
      : `${pagination.totalItems} of ${totalCollectionGames} games`;

  renderPagination(pagination);

  if (data.length === 0) {
    const emptyText = hasActiveFilters()
      ? 'No games match these filters.'
      : 'Your collection is empty. Add your first game to get started.';
    const actionText = hasActiveFilters() ? 'Clear filters' : 'Add game';
    showGridMessage(emptyText, actionText, hasActiveFilters() ? clearFilters : openCreateDialog);
  } else {
    gridMessage.hidden = true;
  }
}

async function loadStats() {
  const stats = await apiRequest('/api/games/stats');
  renderStats(stats);
}

async function loadLibrary() {
  updateResetButton();
  libraryController?.abort();
  const controller = new AbortController();
  libraryController = controller;
  grid.setAttribute('aria-busy', 'true');

  try {
    const result = await apiRequest(`/api/games?${buildGamesQuery()}`, { signal: controller.signal });
    if (result.pagination.totalPages > 0 && queryState.page > result.pagination.totalPages) {
      queryState.page = result.pagination.totalPages;
      return loadLibrary();
    }
    renderGrid(result);
  } catch (err) {
    if (err.name === 'AbortError') return;
    grid.replaceChildren();
    paginationBar.hidden = true;
    showGridMessage(err.message, 'Try again', loadLibrary);
  } finally {
    if (libraryController === controller) {
      grid.removeAttribute('aria-busy');
    }
  }
}

async function loadDashboard() {
  try {
    await loadStats();
    await loadLibrary();
  } catch (err) {
    summary.textContent = 'The collection could not be loaded.';
    statTotal.textContent = '—';
    statHours.textContent = '—';
    statCompleted.textContent = '—';
    statRating.textContent = '—';
    resultCount.textContent = '';
    grid.replaceChildren();
    paginationBar.hidden = true;
    showGridMessage(`${err.message}. Check that the server is running.`, 'Try again', loadDashboard);
  }
}

function clearFilters() {
  clearTimeout(searchTimer);
  queryState.search = '';
  queryState.platform = '';
  queryState.genre = '';
  queryState.status = '';
  queryState.sort = 'addedAt';
  queryState.order = 'desc';
  queryState.page = 1;
  searchInput.value = '';
  searchClear.hidden = true;
  genreFilter.value = '';
  statusFilter.value = '';
  sortFilter.value = 'addedAt';
  orderFilter.value = 'desc';
  updatePlatformTabs();
  loadLibrary();
}

function renderPickerCard(game, stateClass) {
  const tags = el(
    'ul',
    { className: 'picker-tags' },
    game.genres.map((genre) => el('li', { text: genre }))
  );

  const meta = el('div', { className: 'picker-meta' }, [
    el('p', { className: 'picker-game-title', text: game.title }),
    el('p', { className: 'picker-game-dev', text: `${game.developer}, ${game.releaseYear}` }),
    el('span', { className: `status status-${game.status}`, text: game.platform }),
    tags,
  ]);

  const card = el('div', { className: `picker-card ${stateClass}` }, [
    createCoverElement(game, 'picker-cover'),
    meta,
  ]);

  pickerStage.replaceChildren(card);
}

function renderPickerEmpty() {
  pickerSub.textContent = 'No unplayed backlog games are available right now.';
  pickerStage.replaceChildren(
    el('div', { className: 'picker-empty' }, [
      el('p', { text: 'Add a game with status Backlog to let Maets pick what to start next.' }),
    ])
  );

  const closeBtn = el('button', {
    className: 'btn btn-ghost',
    attrs: { type: 'button', 'data-close': '' },
    text: 'Close',
  });
  const addBtn = el('button', {
    className: 'btn btn-primary',
    attrs: { type: 'button' },
    text: 'Add a game',
  });
  addBtn.addEventListener('click', () => {
    pickerDialog.close();
    openCreateDialog();
  });

  pickerActions.replaceChildren(closeBtn, addBtn);
}

function pickRandomBacklogGame(backlog) {
  if (backlog.length === 1) return backlog[0];
  const pool = backlog.filter((game) => game.id !== lastPickedId);
  return pool[Math.floor(Math.random() * pool.length)];
}

function startBacklogRoll() {
  clearTimeout(rollTimer);

  if (backlogGames.length === 0) {
    renderPickerEmpty();
    return;
  }

  const chosen = pickRandomBacklogGame(backlogGames);
  lastPickedId = chosen.id;

  const finishPick = () => {
    pickerSub.textContent =
      backlogGames.length === 1
        ? 'Only one game is in your backlog right now.'
        : `Picked from ${backlogGames.length} games in your backlog.`;
    renderPickerCard(chosen, 'is-picked');

    const rerollBtn = el('button', {
      className: 'btn btn-ghost',
      attrs: { type: 'button', disabled: backlogGames.length < 2 ? '' : null },
      text: 'Pick another',
    });
    rerollBtn.addEventListener('click', startBacklogRoll);

    const openBtn = el('button', {
      className: 'btn btn-primary',
      attrs: { type: 'button' },
      text: 'View details',
    });
    openBtn.addEventListener('click', () => {
      pickerDialog.close();
      openDetails(chosen.id);
    });

    pickerActions.replaceChildren(rerollBtn, openBtn);
  };

  if (reducedMotionQuery.matches || backlogGames.length === 1) {
    finishPick();
    return;
  }

  pickerSub.textContent = `Choosing from ${backlogGames.length} games in your backlog…`;
  pickerActions.replaceChildren(
    el('button', { className: 'btn btn-ghost', attrs: { type: 'button', disabled: '' }, text: 'Pick another' }),
    el('button', { className: 'btn btn-primary', attrs: { type: 'button', disabled: '' }, text: 'Choosing…' })
  );

  const delays = [60, 70, 85, 100, 120, 145, 175, 210];
  let step = 0;

  const tick = () => {
    const sample = backlogGames[Math.floor(Math.random() * backlogGames.length)];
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

function createDetailRow(label, valueContent, valueClass = '') {
  const dd = el('dd', { className: valueClass });
  if (Array.isArray(valueContent)) {
    dd.append(...valueContent);
  } else {
    dd.textContent = valueContent;
  }
  return el('div', {}, [el('dt', { text: label }), dd]);
}

function renderDetailsView(game) {
  const added = new Date(game.addedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const favValue = game.favorite ? [createGemIcon(), ' Yes'] : 'No';
  const detailsList = el('dl', { className: 'details-list' }, [
    createDetailRow('Platform', game.platform),
    createDetailRow('Status', STATUS_LABELS[game.status] || game.status, `status status-${game.status}`),
    createDetailRow('Played', formatHours(game.hoursPlayed)),
    createDetailRow('Rating', game.rating === null ? 'Not rated' : `${game.rating} out of 10`),
    createDetailRow('Added', added),
    createDetailRow('Favorite', favValue),
  ]);

  const genres = el(
    'ul',
    { className: 'genre-list' },
    game.genres.map((genre) => el('li', { text: genre }))
  );

  const detailsError = el('div', { className: 'details-error', attrs: { role: 'alert', hidden: '' } });

  const statusSelect = el(
    'select',
    { attrs: { 'aria-label': 'Change game status' } },
    Object.entries(STATUS_LABELS).map(([value, label]) =>
      el('option', { attrs: { value, selected: value === game.status ? '' : null }, text: label })
    )
  );

  const addHourBtn = el('button', {
    className: 'btn btn-ghost btn-sm',
    attrs: { type: 'button' },
    text: '+1 h',
  });

  const favBtn = el(
    'button',
    {
      className: 'btn btn-ghost btn-sm',
      attrs: { type: 'button' },
    },
    [createGemIcon(), game.favorite ? 'Remove favorite' : 'Mark favorite']
  );

  async function applyQuickPatch(patch, successMessage) {
    detailsError.hidden = true;
    statusSelect.disabled = true;
    addHourBtn.disabled = true;
    favBtn.disabled = true;

    try {
      const updated = await apiRequest(`/api/games/${encodeURIComponent(game.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      renderDetailsView(updated);
      showToast(successMessage);
      await loadStats();
      await loadLibrary();
    } catch (err) {
      statusSelect.value = game.status;
      renderErrorBox(detailsError, 'Update rejected.', err.payload || { message: err.message });
    } finally {
      statusSelect.disabled = false;
      addHourBtn.disabled = false;
      favBtn.disabled = false;
    }
  }

  statusSelect.addEventListener('change', () => {
    applyQuickPatch({ status: statusSelect.value }, `Status set to ${STATUS_LABELS[statusSelect.value]}.`);
  });

  addHourBtn.addEventListener('click', () => {
    const nextHours = Number((game.hoursPlayed + 1).toFixed(1));
    applyQuickPatch({ hoursPlayed: nextHours }, `${game.title}: ${formatHours(nextHours)} logged.`);
  });

  favBtn.addEventListener('click', () => {
    const nextFav = !game.favorite;
    applyQuickPatch(
      { favorite: nextFav },
      nextFav ? `${game.title} added to favorites.` : `${game.title} removed from favorites.`
    );
  });

  const quickPatch = el('div', { className: 'quick-patch' }, [
    el('p', { className: 'quick-patch-label', text: 'Quick update (PATCH)' }),
    statusSelect,
    addHourBtn,
    favBtn,
  ]);

  const editBtn = el('button', {
    className: 'btn btn-ghost',
    attrs: { type: 'button' },
    text: 'Edit',
  });
  editBtn.addEventListener('click', () => {
    detailsDialog.close();
    openEditDialog(game);
  });

  const deleteBtn = el('button', {
    className: 'btn btn-danger-ghost',
    attrs: { type: 'button' },
    text: 'Delete',
  });
  deleteBtn.addEventListener('click', () => {
    openDeleteDialog(game);
  });

  const actions = el('div', { className: 'details-actions' }, [deleteBtn, editBtn]);

  const infoCol = el('div', { className: 'details-info' }, [
    el('h2', { id: 'details-title', text: game.title }),
    el('p', { className: 'details-sub', text: `${game.developer}, ${game.releaseYear}` }),
    detailsList,
    genres,
    quickPatch,
    detailsError,
    actions,
  ]);

  const layout = el('div', { className: 'details' }, [createCoverElement(game, 'details-cover'), infoCol]);
  detailsBody.replaceChildren(layout);
}

async function openDetails(id) {
  detailsBody.replaceChildren(el('p', { className: 'details-loading', text: 'Loading…' }));
  detailsDialog.showModal();
  detailsDialog.focus({ preventScroll: true });

  try {
    const game = await apiRequest(`/api/games/${encodeURIComponent(id)}`);
    renderDetailsView(game);
  } catch (err) {
    detailsBody.replaceChildren(el('p', { className: 'details-loading', text: err.message }));
  }
}

function openCreateDialog() {
  editingGameId = null;
  addForm.reset();
  addTitle.textContent = 'Add a game';
  addSubmit.textContent = 'Add to collection';
  formError.hidden = true;
  addDialog.showModal();
  if (finePointerQuery.matches) {
    addForm.elements.title.focus();
  } else {
    addDialog.focus({ preventScroll: true });
  }
}

function openEditDialog(game) {
  editingGameId = game.id;
  addForm.reset();
  addTitle.textContent = 'Edit game';
  addSubmit.textContent = 'Save changes';
  formError.hidden = true;

  addForm.elements.title.value = game.title;
  addForm.elements.developer.value = game.developer;
  addForm.elements.releaseYear.value = String(game.releaseYear);
  addForm.elements.platform.value = game.platform;
  addForm.elements.status.value = game.status;
  addForm.elements.genres.value = game.genres.join(', ');
  addForm.elements.hoursPlayed.value = String(game.hoursPlayed);
  addForm.elements.rating.value = game.rating === null ? '' : String(game.rating);
  addForm.elements.cover.value = game.cover || '';
  addForm.elements.favorite.checked = Boolean(game.favorite);

  addDialog.showModal();
  if (finePointerQuery.matches) {
    addForm.elements.title.focus();
  } else {
    addDialog.focus({ preventScroll: true });
  }
}

function openDeleteDialog(game) {
  pendingDeleteGame = game;
  deleteError.hidden = true;
  deleteMessage.replaceChildren(
    'Remove ',
    el('strong', { text: game.title }),
    ` (${game.platform}) from your collection? This action cannot be undone.`
  );
  deleteDialog.showModal();
  deleteDialog.focus({ preventScroll: true });
}

function readForm() {
  const form = new FormData(addForm);
  const toNumber = (value) => (value.trim() === '' ? undefined : Number(value));

  return {
    title: form.get('title'),
    developer: form.get('developer'),
    releaseYear: toNumber(form.get('releaseYear')),
    platform: form.get('platform'),
    genres: form
      .get('genres')
      .split(',')
      .map((genre) => genre.trim())
      .filter(Boolean),
    status: form.get('status'),
    hoursPlayed: toNumber(form.get('hoursPlayed')),
    rating: form.get('rating') ? Number(form.get('rating')) : null,
    cover: form.get('cover').trim() || null,
    favorite: form.get('favorite') === 'on',
  };
}

async function submitGame(event) {
  event.preventDefault();
  formError.hidden = true;
  addSubmit.disabled = true;
  const isEdit = editingGameId !== null;
  addSubmit.textContent = 'Saving…';

  const url = isEdit ? `/api/games/${encodeURIComponent(editingGameId)}` : '/api/games';
  const method = isEdit ? 'PUT' : 'POST';

  try {
    const saved = await apiRequest(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(readForm()),
    });

    addForm.reset();
    addDialog.close();
    editingGameId = null;
    showToast(isEdit ? `Saved changes to ${saved.title}.` : `${saved.title} was added to the collection.`);
    await loadStats();
    await loadLibrary();
  } catch (err) {
    renderErrorBox(formError, 'Not saved.', err.payload || { message: err.message });
  } finally {
    addSubmit.disabled = false;
    addSubmit.textContent = editingGameId ? 'Save changes' : 'Add to collection';
  }
}

async function confirmDelete() {
  if (!pendingDeleteGame) return;
  const target = pendingDeleteGame;
  deleteError.hidden = true;
  confirmDeleteButton.disabled = true;
  confirmDeleteButton.textContent = 'Deleting…';

  try {
    await apiRequest(`/api/games/${encodeURIComponent(target.id)}`, { method: 'DELETE' });
    pendingDeleteGame = null;
    deleteDialog.close();
    if (detailsDialog.open) detailsDialog.close();
    showToast(`${target.title} was deleted.`);
    await loadStats();
    await loadLibrary();
  } catch (err) {
    renderErrorBox(deleteError, 'Could not delete.', err.payload || { message: err.message });
  } finally {
    confirmDeleteButton.disabled = false;
    confirmDeleteButton.textContent = 'Delete game';
  }
}

initAmbientPixels(document.querySelector('#ambient-pixels'));

platformTabs.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  queryState.platform = button.dataset.platform;
  queryState.page = 1;
  updatePlatformTabs();
  loadLibrary();
});

searchInput.addEventListener('input', () => {
  searchClear.hidden = searchInput.value === '';
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    queryState.search = searchInput.value.trim();
    queryState.page = 1;
    loadLibrary();
  }, 180);
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  clearTimeout(searchTimer);
  queryState.search = searchInput.value.trim();
  queryState.page = 1;
  loadLibrary();
  librarySection.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth', block: 'start' });
  if (!finePointerQuery.matches) {
    searchInput.blur();
  }
});

searchClear.addEventListener('click', () => {
  clearTimeout(searchTimer);
  searchInput.value = '';
  searchClear.hidden = true;
  queryState.search = '';
  queryState.page = 1;
  searchInput.focus();
  loadLibrary();
});

genreFilter.addEventListener('change', () => {
  queryState.genre = genreFilter.value;
  queryState.page = 1;
  loadLibrary();
});

statusFilter.addEventListener('change', () => {
  queryState.status = statusFilter.value;
  queryState.page = 1;
  loadLibrary();
});

sortFilter.addEventListener('change', () => {
  queryState.sort = sortFilter.value;
  queryState.order = queryState.sort === 'title' ? 'asc' : 'desc';
  orderFilter.value = queryState.order;
  queryState.page = 1;
  loadLibrary();
});

orderFilter.addEventListener('change', () => {
  queryState.order = orderFilter.value;
  queryState.page = 1;
  loadLibrary();
});

limitFilter.addEventListener('change', () => {
  queryState.limit = Number(limitFilter.value);
  queryState.page = 1;
  loadLibrary();
});

pagePrev.addEventListener('click', () => {
  if (queryState.page <= 1) return;
  queryState.page -= 1;
  loadLibrary();
  librarySection.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth', block: 'start' });
});

pageNext.addEventListener('click', () => {
  queryState.page += 1;
  loadLibrary();
  librarySection.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth', block: 'start' });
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

deleteDialog.addEventListener('close', () => {
  pendingDeleteGame = null;
});

document.addEventListener('click', (event) => {
  const card = event.target.closest('[data-id]');
  if (card) openDetails(card.dataset.id);

  const closeButton = event.target.closest('[data-close]');
  if (closeButton) closeButton.closest('dialog').close();
});

document.querySelector('#open-add').addEventListener('click', openCreateDialog);
addForm.addEventListener('submit', submitGame);
confirmDeleteButton.addEventListener('click', confirmDelete);

loadDashboard();
