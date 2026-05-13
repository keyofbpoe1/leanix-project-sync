// Prevent infinite webhook recursion
export function isLoopRequest(req) {
  return req.headers["x-webhook-source"] === "project-updater";
}

// Prevent unnecessary updates
export function hasProgressChanged(current, next) {
  return Number(current) !== Number(next);
}