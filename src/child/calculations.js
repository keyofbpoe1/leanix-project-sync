// Calculates % of inactive applications
export function calculateInactiveStats(project) {
  const edges = project?.relProjectToApplication?.edges ?? [];
  const total = edges.length;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const inactive = edges.filter(({ node }) => {
    if (!node?.activeUntil) return false;
    return new Date(node.activeUntil) <= today;
  }).length;

  return {
    total,
    inactive,
    percentage: total === 0 ? 0 : Math.round((inactive / total) * 100)
  };
}