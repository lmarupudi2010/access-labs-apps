// Two things the site needs when the server is busy (HTTP 429) or a request
// simply fails:
//
//  1. withRetry — try again up to three times, waiting a little longer each time.
//  2. loadOnce — lists that rarely change (site settings, plans, countries, apps,
//     the free starters) are fetched once per visit and reused by every page, so
//     moving between pages cannot ask for the same list over and over.
//
// A failed load is never cached: the next attempt really goes back to the server.

const RETRY_DELAYS_MS = [700, 1600, 3500];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withRetry(loader, delays = RETRY_DELAYS_MS) {
  let lastError = null;
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    try {
      return await loader();
    } catch (error) {
      lastError = error;
      if (attempt < delays.length) await wait(delays[attempt]);
    }
  }
  throw lastError;
}

const cache = new Map();

export function loadOnce(key, loader) {
  if (!cache.has(key)) {
    const pending = withRetry(loader).catch((error) => {
      // Nothing is kept on failure, so "Try again" asks the server again.
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
  }
  return cache.get(key);
}

export function forgetCached(key) {
  cache.delete(key);
}

// Keys used by the shared lists, so a page and a hook can agree on one request.
export const CACHE_KEYS = {
  siteSetting: "siteSetting",
  plans: "plans",
  countries: "countries",
  ageStarters: "ageStarters",
  apps: "catalog:App",
};