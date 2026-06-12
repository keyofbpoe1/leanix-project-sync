// Import shared utilities for authentication, GraphQL execution, and safety guards
import { getAccessToken } from "../shared/auth.js";
import { runGraphQL } from "../shared/graphql.js";
import { isThrottled } from "../shared/debounce.js";
import { isLoopRequest } from "../shared/guards.js";

// Import calculation logic for aggregating child progress
import { calculateOverallProgress } from "./calculations.js";

// Main handler for updating parent project progress
export default async function handler(req, res) {
  try {
    // ✅ Loop prevention:
    // - Skip if this is an external webhook loop
    // - Allow internal calls (child → parent propagation)
    if (!req.internalCall && isLoopRequest(req)) {
      return { success: false, reason: "loop prevented" };
    }

    // Extract project (Fact Sheet) ID from request body
    const id = req.body?.factSheet?.id;

    // Validate required input
    if (!id) {
      return { success: false, error: "Missing ID" };
    }

    // ✅ Debounce repeated updates for the same project
    if (isThrottled(id)) {
      return { success: false, reason: "throttled" };
    }

    // Retrieve access token for authenticated API calls
    const token = await getAccessToken();

    // ✅ GraphQL query:
    // Fetch parent project + all child projects with their progress data
    const query = `
      query ($id: ID!) {
        factSheet(id: $id) {
          ... on Project {
            id
            name
            useAutocompCalc
            projectStatus {
              edges {
                node {
                  progress
                  description
                }
              }
            }
            relToChild {
              edges {
                node {
                  factSheet {
                    ... on Project {
                      id
                      name
                      projectStatus {
                        edges {
                          node {
                            progress
                            description
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    // Execute query and extract project data
    const { factSheet: project } =
      await runGraphQL(query, { id }, token);

    // ✅ Log full response for debugging / inspection
    console.log(
      "📦 Full GraphQL response:",
      JSON.stringify(project, null, 2)
    );

    // Exit early if not a valid Project
    if (!project) {
      return { success: false, error: "Not a Project" };
    }

    // ✅ Skip if automatic calculation is disabled for this project
    if (project.useAutocompCalc === "No") {
      return { success: false, error: "auto calc disabled" };
    }

    // ✅ Compute:
    // - total number of children
    // - average progress across children
    // - list of children (for detailed reporting)
    const { total, avg, children } =
      calculateOverallProgress(project);

    // ✅ Build a human-readable breakdown of each child project
    // This will be included in the description field
    const childDetails = children
      .map(child => {
        // Extract first projectStatus node safely
        const node =
          child?.projectStatus?.edges?.[0]?.node;

        // Default progress to 0 if missing
        const progress = node?.progress ?? 0;

        // Provide fallback description if missing
        const description =
          node?.description ??
          "No status description available.";

        // Format each child entry
        return `- ${child.name}: ${progress}% — ${description}`;
      })
      .join("\n");

    // ✅ Construct new description for the parent project
    // Includes summary + detailed breakdown
    const newDescription = `${total} child projects with an average completion of ${avg}%.
This value is calculated as the mean of all child project progress values, with missing progress treated as 0%.

Sub-project breakdown:
${childDetails}`;

    // ✅ Extract CURRENT stored progress + description
    const currentNode =
      project?.projectStatus?.edges?.[0]?.node || {};

    const currentProgress = currentNode?.progress ?? 0;
    const currentDescription = currentNode?.description ?? "";

    // ✅ Log comparison to help debug change detection
    console.log("📊 Comparison:", {
      currentProgress,
      newProgress: avg,
      sameProgress: currentProgress === avg,
      sameDescription: currentDescription === newDescription
    });

    // ✅ Determine if anything actually changed
    const isSameProgress =
      Number(currentProgress) === Number(avg);

    const isSameDescription =
      currentDescription === newDescription;

    // Skip update if BOTH progress and description are unchanged
    if (isSameProgress && isSameDescription) {
      console.log(
        `⏭ No change (full match) for parent ${id}`
      );

      return { success: true, skipped: "no change" };
    }

    // ✅ Build updated projectStatus payload
    const today = new Date().toISOString().split("T")[0];

    const value = JSON.stringify({
      date: today,
      description: newDescription,
      progress: avg
    });

    // ✅ GraphQL mutation to persist updated values
    const mutation = `
      mutation ($id: ID!, $patches: [Patch]!) {
        updateFactSheet(id: $id, patches: $patches) {
          factSheet { id }
        }
      }
    `;

    // Execute mutation to update parent project
    await runGraphQL(
      mutation,
      {
        id,
        patches: [
          {
            op: "replace",
            path: "/projectStatus",
            value
          }
        ]
      },
      token
    );

    // Log successful update with before/after values
    console.log(
      `✅ Parent updated: ${id} (${currentProgress}% → ${avg}%)`
    );

    // Return success response
    return {
      success: true,
      projectId: id,
      previous: currentProgress,
      new: avg
    };

  } catch (err) {
    // ✅ Catch and log unexpected errors
    console.error("❌ Parent handler error:", err.message);

    return {
      success: false,
      error: err.message
    };
  }
}