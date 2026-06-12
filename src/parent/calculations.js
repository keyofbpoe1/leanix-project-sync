// Calculates overall progress for a project based on its child projects
// Progress is defined as the average of all child project progress values
export function calculateOverallProgress(project) {
  // Extract child fact sheets from relationship edges
  // - Safely fall back to empty array if relToChild is undefined
  // - Map edges → actual factSheet node
  // - Filter out any null/undefined values
  const children = (project.relToChild?.edges || [])
    .map(e => e.node.factSheet)
    .filter(Boolean);

  // Total number of child projects
  const total = children.length;

  // Accumulator for summing progress values
  let sum = 0;

  // Iterate over each child project
  children.forEach(child => {
    // Safely access the child's progress value:
    // - projectStatus is an array (edges)
    // - take the first entry if it exists
    // - default to 0 if no progress is found
    const progress =
      child?.projectStatus?.edges?.[0]?.node?.progress ?? 0;

    // Add to running total
    sum += progress;
  });

  // Calculate average progress:
  // - Avoid division by zero
  // - Round to nearest whole number
  const avg = total === 0 ? 0 : Math.round(sum / total);

  // Return summary data
  return {
    total,     // number of child projects
    avg,       // average progress across children
    children   // raw child objects (useful for further processing)
  };
}