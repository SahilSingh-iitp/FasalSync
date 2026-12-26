const entries = new Map();

export function cached(key, ttlMs, loader, now = Date.now) {
  const existing = entries.get(key);
  if (existing && existing.expiresAt > now()) return Promise.resolve(existing.value);
  if (existing?.pending) return existing.pending;

  const pending = Promise.resolve().then(loader).then((value) => {
    entries.set(key, { value, expiresAt: now() + ttlMs });
    return value;
  }).catch((error) => {
    entries.delete(key);
    throw error;
  });
  entries.set(key, { pending, expiresAt: 0 });
  return pending;
}

export function clearIntelligenceCache() {
  entries.clear();
}
