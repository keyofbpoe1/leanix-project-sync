// Simple in-memory debounce (per Fact Sheet ID)
const lastProcessed = new Map();

export function isThrottled(id) {
  const now = Date.now();
  const last = lastProcessed.get(id);

  if (last && now - last < 10000) {
    return true;
  }

  lastProcessed.set(id, now);
  return false;
}