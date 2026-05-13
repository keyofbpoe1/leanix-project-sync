export function calculateOverallProgress(project) {
  const children = (project.relToChild?.edges || [])
    .map(e => e.node.factSheet)
    .filter(Boolean);

  const total = children.length;

  let sum = 0;

  children.forEach(child => {
    const progress =
      child?.projectStatus?.edges?.[0]?.node?.progress ?? 0;

    sum += progress;
  });

  const avg = total === 0 ? 0 : Math.round(sum / total);

  return {
    total,
    avg,
    children
  };
}