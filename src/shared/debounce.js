// Simple in-memory debounce store (per Fact Sheet ID)
// Stores the timestamp of the last processed request for each ID
const lastProcessed = new Map();

// Checks whether a given ID should be throttled (rate-limited)
export function isThrottled(id) {
  // Current timestamp in milliseconds
  const now = Date.now();

  // Retrieve the last processed timestamp for this ID (if any)
  const last = lastProcessed.get(id);

  // If this ID was processed recently (within 10 seconds), throttle it
  if (last && now - last < 10000) {
    return true;
  }

  // Otherwise, update the timestamp to mark this request as processed "now"
  lastProcessed.set(id, now);

  // Allow processing to continue
  return false;
}