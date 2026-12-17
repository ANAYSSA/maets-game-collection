import { AppError } from './errorHandler.js';

export const PLATFORMS = ['PC', 'PlayStation 5', 'Xbox Series X|S', 'Nintendo Switch'];
export const STATUSES = ['playing', 'completed', 'backlog', 'dropped'];
export const SORT_FIELDS = ['title', 'releaseYear', 'rating', 'hoursPlayed', 'addedAt'];
export const ORDERS = ['asc', 'desc'];

const PROTECTED_FIELDS = ['id', 'addedAt'];
const ALLOWED_FIELDS = new Set([
  'title',
  'developer',
  'releaseYear',
  'platform',
  'genres',
  'status',
  'rating',
  'hoursPlayed',
  'favorite',
  'cover',
]);

const FIRST_YEAR = 1970;
const MAX_HOURS = 20000;
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 50;

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function validateCrossFieldRules(record) {
  const details = [];
  const hours = record.hoursPlayed ?? 0;

  if (record.status === 'completed' && hours === 0) {
    details.push({
      field: 'hoursPlayed',
      message: 'A completed game must have more than 0 hours played',
    });
  }

  if (record.rating !== undefined && record.rating !== null && hours === 0) {
    details.push({
      field: 'rating',
      message: 'A game with 0 hours played cannot be rated',
    });
  }

  return details;
}

export function validateGameData(data, { partial = false } = {}) {
  if (!isPlainObject(data)) {
    return [{ field: 'body', message: 'Request body must be a JSON object' }];
  }

  const details = [];
  const keys = Object.keys(data);

  if (partial && keys.length === 0) {
    return [{ field: 'body', message: 'At least one field must be provided for PATCH' }];
  }

  for (const field of PROTECTED_FIELDS) {
    if (field in data) {
      details.push({ field, message: `${field} is managed by the server and cannot be set` });
    }
  }

  for (const key of keys) {
    if (!PROTECTED_FIELDS.includes(key) && !ALLOWED_FIELDS.has(key)) {
      details.push({ field: key, message: `${key} is not a supported field` });
    }
  }

  const lastYear = new Date().getFullYear() + 1;

  if (!partial || 'title' in data) {
    if (!isNonEmptyString(data.title)) {
      details.push({ field: 'title', message: 'title is required' });
    } else if (data.title.trim().length > 120) {
      details.push({ field: 'title', message: 'title must be 120 characters or fewer' });
    }
  }

  if (!partial || 'developer' in data) {
    if (!isNonEmptyString(data.developer)) {
      details.push({ field: 'developer', message: 'developer is required' });
    } else if (data.developer.trim().length > 120) {
      details.push({ field: 'developer', message: 'developer must be 120 characters or fewer' });
    }
  }

  if (!partial || 'releaseYear' in data) {
    if (!Number.isInteger(data.releaseYear) || data.releaseYear < FIRST_YEAR || data.releaseYear > lastYear) {
      details.push({
        field: 'releaseYear',
        message: `releaseYear must be an integer between ${FIRST_YEAR} and ${lastYear}`,
      });
    }
  }

  if (!partial || 'platform' in data) {
    if (!PLATFORMS.includes(data.platform)) {
      details.push({
        field: 'platform',
        message: `platform must be one of: ${PLATFORMS.join(', ')}`,
      });
    }
  }

  if (!partial || 'genres' in data) {
    if (
      !Array.isArray(data.genres) ||
      data.genres.length === 0 ||
      data.genres.length > 5 ||
      !data.genres.every(isNonEmptyString)
    ) {
      details.push({
        field: 'genres',
        message: 'genres must be an array of 1 to 5 non-empty strings',
      });
    }
  }

  if (!partial || 'status' in data) {
    if (!STATUSES.includes(data.status)) {
      details.push({
        field: 'status',
        message: `status must be one of: ${STATUSES.join(', ')}`,
      });
    }
  }

  if ('hoursPlayed' in data && data.hoursPlayed !== undefined) {
    if (
      typeof data.hoursPlayed !== 'number' ||
      !Number.isFinite(data.hoursPlayed) ||
      data.hoursPlayed < 0 ||
      data.hoursPlayed > MAX_HOURS
    ) {
      details.push({
        field: 'hoursPlayed',
        message: `hoursPlayed must be a number between 0 and ${MAX_HOURS}`,
      });
    }
  }

  if ('rating' in data && data.rating !== undefined && data.rating !== null) {
    if (!Number.isInteger(data.rating) || data.rating < 1 || data.rating > 10) {
      details.push({ field: 'rating', message: 'rating must be an integer between 1 and 10' });
    }
  }

  if ('favorite' in data && data.favorite !== undefined && typeof data.favorite !== 'boolean') {
    details.push({ field: 'favorite', message: 'favorite must be a boolean' });
  }

  if ('cover' in data && data.cover !== undefined && data.cover !== null && data.cover !== '') {
    if (typeof data.cover !== 'string' || !/^(https?:\/\/|\/covers\/)/.test(data.cover.trim())) {
      details.push({
        field: 'cover',
        message: 'cover must start with http://, https://, or /covers/',
      });
    }
  }

  if (!partial && details.length === 0) {
    details.push(...validateCrossFieldRules(data));
  }

  return details;
}

export function validateMergedGame(record) {
  return validateCrossFieldRules(record);
}

function normalizeFullPayload(body) {
  return {
    title: body.title.trim(),
    developer: body.developer.trim(),
    releaseYear: body.releaseYear,
    platform: body.platform,
    genres: body.genres.map((genre) => genre.trim()),
    status: body.status,
    rating: body.rating ?? null,
    hoursPlayed: body.hoursPlayed ?? 0,
    favorite: body.favorite ?? false,
    cover: body.cover && body.cover.trim() !== '' ? body.cover.trim() : null,
  };
}

function normalizePatchPayload(body) {
  const patch = {};

  if ('title' in body) patch.title = body.title.trim();
  if ('developer' in body) patch.developer = body.developer.trim();
  if ('releaseYear' in body) patch.releaseYear = body.releaseYear;
  if ('platform' in body) patch.platform = body.platform;
  if ('genres' in body) patch.genres = body.genres.map((genre) => genre.trim());
  if ('status' in body) patch.status = body.status;
  if ('hoursPlayed' in body) patch.hoursPlayed = body.hoursPlayed ?? 0;
  if ('rating' in body) patch.rating = body.rating ?? null;
  if ('favorite' in body) patch.favorite = body.favorite;
  if ('cover' in body) {
    patch.cover = body.cover && body.cover.trim() !== '' ? body.cover.trim() : null;
  }

  return patch;
}

function createBodyValidator({ partial }) {
  return (req, res, next) => {
    const details = validateGameData(req.body, { partial });
    if (details.length > 0) {
      return next(new AppError(400, 'Validation failed', 'Please fix the invalid fields', { details }));
    }

    req.validatedBody = partial ? normalizePatchPayload(req.body) : normalizeFullPayload(req.body);
    return next();
  };
}

export const validateGameCreate = createBodyValidator({ partial: false });
export const validateGameReplace = createBodyValidator({ partial: false });
export const validateGamePatch = createBodyValidator({ partial: true });

function parsePositiveInt(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    return null;
  }
  return Number.parseInt(raw.trim(), 10);
}

export function validateGamesQuery(req, res, next) {
  const details = [];
  const rawQuery = req.query || {};

  let platform = '';
  if (rawQuery.platform !== undefined && String(rawQuery.platform).trim() !== '') {
    const needle = String(rawQuery.platform).trim().toLowerCase();
    const matched = PLATFORMS.find((item) => item.toLowerCase() === needle);
    if (!matched) {
      details.push({
        field: 'platform',
        message: `platform must be one of: ${PLATFORMS.join(', ')}`,
      });
    } else {
      platform = matched;
    }
  }

  let status = '';
  if (rawQuery.status !== undefined && String(rawQuery.status).trim() !== '') {
    const needle = String(rawQuery.status).trim().toLowerCase();
    if (!STATUSES.includes(needle)) {
      details.push({
        field: 'status',
        message: `status must be one of: ${STATUSES.join(', ')}`,
      });
    } else {
      status = needle;
    }
  }

  const genre = rawQuery.genre !== undefined ? String(rawQuery.genre).trim() : '';
  const searchSource = rawQuery.search !== undefined ? rawQuery.search : rawQuery.q;
  const search = searchSource !== undefined ? String(searchSource).trim() : '';

  let sort = 'addedAt';
  if (rawQuery.sort !== undefined && String(rawQuery.sort).trim() !== '') {
    const rawSort = String(rawQuery.sort).trim();
    if (!SORT_FIELDS.includes(rawSort)) {
      details.push({
        field: 'sort',
        message: `sort must be one of: ${SORT_FIELDS.join(', ')}`,
      });
    } else {
      sort = rawSort;
    }
  }

  let order = sort === 'title' ? 'asc' : 'desc';
  if (rawQuery.order !== undefined && String(rawQuery.order).trim() !== '') {
    const rawOrder = String(rawQuery.order).trim().toLowerCase();
    if (!ORDERS.includes(rawOrder)) {
      details.push({
        field: 'order',
        message: `order must be one of: ${ORDERS.join(', ')}`,
      });
    } else {
      order = rawOrder;
    }
  }

  let page = DEFAULT_PAGE;
  if (rawQuery.page !== undefined && String(rawQuery.page).trim() !== '') {
    const parsedPage = parsePositiveInt(String(rawQuery.page));
    if (parsedPage === null || parsedPage < 1) {
      details.push({ field: 'page', message: 'page must be an integer greater than or equal to 1' });
    } else {
      page = parsedPage;
    }
  }

  let limit = DEFAULT_LIMIT;
  if (rawQuery.limit !== undefined && String(rawQuery.limit).trim() !== '') {
    const parsedLimit = parsePositiveInt(String(rawQuery.limit));
    if (parsedLimit === null || parsedLimit < 1 || parsedLimit > MAX_LIMIT) {
      details.push({ field: 'limit', message: `limit must be an integer between 1 and ${MAX_LIMIT}` });
    } else {
      limit = parsedLimit;
    }
  }

  if (details.length > 0) {
    return next(new AppError(400, 'Validation failed', 'Invalid query parameters', { details }));
  }

  req.validatedQuery = { platform, genre, status, search, sort, order, page, limit };
  return next();
}
