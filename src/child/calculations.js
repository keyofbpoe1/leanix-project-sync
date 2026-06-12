// Calculates statistics for inactive (completed) applications within a project
// "Inactive" is defined as applications where appComplete === "Yes"
export function calculateInactiveStats(project) {
  // Safely access the application edges array, defaulting to empty if undefined/null
  const edges = project?.relProjectToApplication?.edges ?? [];

  // Total number of applications
  const total = edges.length;

  // Count applications marked as complete ("inactive")
  const inactive = edges.filter(({ node }) => {
    // Ensure node exists and check completion flag
    return node?.appComplete === "Yes";
  }).length;

  // Return summary statistics
  return {
    total, // total number of applications
    inactive, // number of completed (inactive) applications
    // Percentage of inactive applications (rounded to nearest whole number)
    percentage: total === 0 ? 0 : Math.round((inactive / total) * 100)
  };
}