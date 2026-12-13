export const PLATFORMS = ['PC', 'PlayStation 5', 'Xbox Series X|S', 'Nintendo Switch'];
export const STATUSES = ['playing', 'completed', 'backlog', 'dropped'];

const FIRST_YEAR = 1970;
const MAX_HOURS = 20000;

function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Returns a list of problems. An empty list means the game can be saved.
export function validateGame(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return ['Request body must be a JSON object'];
  }

  const errors = [];
  const { title, developer, releaseYear, platform, genres, status, rating, hoursPlayed, favorite, cover } = body;
  const lastYear = new Date().getFullYear() + 1;
  const hours = hoursPlayed ?? 0;

  if (!isText(title)) {
    errors.push('title is required');
  } else if (title.trim().length > 120) {
    errors.push('title must be 120 characters or fewer');
  }

  if (!isText(developer)) {
    errors.push('developer is required');
  }

  if (!Number.isInteger(releaseYear) || releaseYear < FIRST_YEAR || releaseYear > lastYear) {
    errors.push(`releaseYear must be a whole number between ${FIRST_YEAR} and ${lastYear}`);
  }

  if (!PLATFORMS.includes(platform)) {
    errors.push(`platform must be one of: ${PLATFORMS.join(', ')}`);
  }

  if (!Array.isArray(genres) || genres.length === 0 || genres.length > 5 || !genres.every(isText)) {
    errors.push('genres must be a list of 1 to 5 genre names');
  }

  if (!STATUSES.includes(status)) {
    errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  }

  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0 || hours > MAX_HOURS) {
    errors.push(`hoursPlayed must be a number from 0 to ${MAX_HOURS}`);
  } else if (status === 'completed' && hours === 0) {
    errors.push('a completed game needs at least some hours played');
  }

  if (rating !== undefined && rating !== null) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
      errors.push('rating must be a whole number from 1 to 10');
    } else if (hours === 0) {
      errors.push('you cannot rate a game with 0 hours played');
    }
  }

  if (favorite !== undefined && typeof favorite !== 'boolean') {
    errors.push('favorite must be true or false');
  }

  if (cover !== undefined && cover !== null && cover !== '') {
    if (typeof cover !== 'string' || !/^(https?:\/\/|\/covers\/)/.test(cover)) {
      errors.push('cover must be an http(s) link or a path starting with /covers/');
    }
  }

  return errors;
}

// Picks only the fields we store, so extra keys like "id" from the client are ignored.
export function toGame(body) {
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
    cover: body.cover || null,
  };
}
