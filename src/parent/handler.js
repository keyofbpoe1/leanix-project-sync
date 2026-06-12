import { getAccessToken } from "../shared/auth.js";
import { runGraphQL } from "../shared/graphql.js";
import { isThrottled } from "../shared/debounce.js";
import { isLoopRequest } from "../shared/guards.js";
import { calculateOverallProgress } from "./calculations.js";

export default async function handler(req, res) {
  try {
    // ✅ Loop prevention (allow internal calls)
    if (!req.internalCall && isLoopRequest(req)) {
      return { success: false, reason: "loop prevented" };
    }

    const id = req.body?.factSheet?.id;

    if (!id) {
      return { success: false, error: "Missing ID" };
    }

    // ✅ Debounce
    if (isThrottled(id)) {
      return { success: false, reason: "throttled" };
    }

    const token = await getAccessToken();

    // ✅ Fetch data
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

    const { factSheet: project } =
      await runGraphQL(query, { id }, token);

    // ✅ FULL GRAPHQL LOGGING
    console.log(
      "📦 Full GraphQL response:",
      JSON.stringify(project, null, 2)
    );

    if (!project) {
      return { success: false, error: "Not a Project" };
    }

    // ✅ Skip if auto calculation is disabled
    if (project.useAutocompCalc === "No") {
      return { success: false, error: "auto calc disabled" };
    }

    // ✅ Calculate new values
    const { total, avg, children } =
      calculateOverallProgress(project);

    // ✅ Build child breakdown FIRST (needed for comparison)
    const childDetails = children
      .map(child => {
        const node =
          child?.projectStatus?.edges?.[0]?.node;

        const progress = node?.progress ?? 0;

        const description =
          node?.description ??
          "No status description available.";

        return `- ${child.name}: ${progress}% — ${description}`;
      })
      .join("\n");

    const newDescription = `${total} child projects with an average completion of ${avg}%.
This value is calculated as the mean of all child project progress values, with missing progress treated as 0%.

Sub-project breakdown:
${childDetails}`;

    // ✅ Extract CURRENT state
    const currentNode =
      project?.projectStatus?.edges?.[0]?.node || {};

    const currentProgress = currentNode?.progress ?? 0;
    const currentDescription = currentNode?.description ?? "";

    // ✅ COMPARISON LOG
    console.log("📊 Comparison:", {
      currentProgress,
      newProgress: avg,
      sameProgress: currentProgress === avg,
      sameDescription: currentDescription === newDescription
    });

    // ✅ FULL CHANGE DETECTION (progress + description)
    const isSameProgress =
      Number(currentProgress) === Number(avg);

    const isSameDescription =
      currentDescription === newDescription;

    if (isSameProgress && isSameDescription) {
      console.log(
        `⏭ No change (full match) for parent ${id}`
      );

      return { success: true, skipped: "no change" };
    }

    // ✅ Build payload
    const today = new Date().toISOString().split("T")[0];

    const value = JSON.stringify({
      date: today,
      description: newDescription,
      progress: avg
    });

    // ✅ Update LeanIX
    const mutation = `
      mutation ($id: ID!, $patches: [Patch]!) {
        updateFactSheet(id: $id, patches: $patches) {
          factSheet { id }
        }
      }
    `;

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

    console.log(
      `✅ Parent updated: ${id} (${currentProgress}% → ${avg}%)`
    );

    return {
      success: true,
      projectId: id,
      previous: currentProgress,
      new: avg
    };

  } catch (err) {
    console.error("❌ Parent handler error:", err.message);

    return {
      success: false,
      error: err.message
    };
  }
}