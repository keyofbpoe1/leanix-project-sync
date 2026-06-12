// Import shared utilities for authentication, GraphQL calls, and safety guards
import { getAccessToken } from "../shared/auth.js";
import { runGraphQL } from "../shared/graphql.js";
import { isThrottled } from "../shared/debounce.js";
import { isLoopRequest, hasProgressChanged } from "../shared/guards.js";

// Import calculation logic for application completion stats
import { calculateInactiveStats } from "./calculations.js";

// Import parent handler to propagate updates upward
import parentHandler from "../parent/handler.js";

// Main API handler function
export default async function handler(req, res) {
  try {
    // ✅ Prevent recursive/self-triggering loops (e.g., webhook feedback loops)
    if (isLoopRequest(req)) {
      return res.status(200).send("Loop prevented");
    }

    // Extract Fact Sheet (project) ID from the request body
    const id = req.body?.factSheet?.id;

    // Validate that an ID was provided
    if (!id) {
      return res.status(400).send("Missing Fact Sheet ID");
    }

    // ✅ Debounce repeated requests for the same ID to avoid excessive processing
    if (isThrottled(id)) {
      return res.status(200).send("Throttled");
    }

    // Retrieve access token for authenticated GraphQL requests
    const token = await getAccessToken();

    // GraphQL query to fetch project data, including:
    // - completion stats
    // - progress field
    // - parent relationships
    const query = `
      query ($id: ID!) {
        factSheet(id: $id) {
          ... on Project {
            id
            name
            useAutocompCalc
            projectStatus {
              edges { node { progress } }
            }
            relProjectToApplication {
              edges { node { appComplete } }
            }
            relToParent {
              edges {
                node { factSheet { id } }
              }
            }
          }
        }
      }
    `;

    // Execute query and extract project data
    const { factSheet: project } =
      await runGraphQL(query, { id }, token);

    // If the fact sheet is not a Project, exit early
    if (!project) {
      return res.status(200).send("Not a Project");
    }

    // ✅ Skip processing if automatic completion calculation is disabled
    if (project.useAutocompCalc === "No") {
      return res.status(200).send("Auto calc disabled");
    }

    // Calculate total applications, completed (inactive), and percentage
    const { total, inactive, percentage } =
      calculateInactiveStats(project);

    // Get the current stored progress value from the project
    const current =
      project?.projectStatus?.edges?.[0]?.node?.progress;

    // ✅ Only proceed if progress has actually changed
    if (!hasProgressChanged(current, percentage)) {
      return res.status(200).send("No change");
    }

    // Format today's date (YYYY-MM-DD)
    const today = new Date().toISOString().split("T")[0];

    // Build new projectStatus value with:
    // - date
    // - human-readable description
    // - numeric progress
    const value = JSON.stringify({
      date: today,
      description: `${inactive} of ${total} applications (${percentage}%) completed`,
      progress: percentage
    });

    // GraphQL mutation to update the projectStatus field
    const mutation = `
      mutation ($id: ID!, $patches: [Patch]!) {
        updateFactSheet(id: $id, patches: $patches) {
          factSheet { id }
        }
      }
    `;

    // Execute the mutation to update progress in the system
    await runGraphQL(
      mutation,
      {
        id,
        patches: [
          { op: "replace", path: "/projectStatus", value }
        ]
      },
      token
    );

    // Log successful update for this project
    console.log(`✅ Child updated: ${id} (${percentage}%)`);

    // ✅ Parent propagation: update all parent Fact Sheets recursively
    const parents = project?.relToParent?.edges ?? [];

    for (const edge of parents) {
      const parentId = edge?.node?.factSheet?.id;

      // Skip if parent ID is missing
      if (!parentId) continue;

      try {
        console.log(`🔁 Triggering parent: ${parentId}`);

        // Call parent handler manually, simulating a webhook request
        const result = await parentHandler(
          {
            body: { factSheet: { id: parentId } },
            internalCall: true, // mark as internal to avoid loops
            headers: {
              "x-webhook-source": "project-updater"
            }
          },
          {
            // Mock response object since this is not an HTTP request
            status: () => ({
              send: () => {},
              json: () => {}
            })
          }
        );

        // Handle various result outcomes

        if (result?.success && !result?.skipped) {
          console.log(`✅ Parent updated: ${parentId}`);

        } else if (result?.skipped) {
          console.log(
            `⏭ Parent skipped (${result.skipped}): ${parentId}`
          );

        } else if (result?.reason === "throttled") {
          console.log(`⏱ Parent throttled: ${parentId}`);

        } else {
          console.error(
            `❌ Parent failed: ${parentId}`,
            result
          );
        }

      } catch (err) {
        // Catch and log errors from parent updates without stopping the loop
        console.error(
          `❌ Parent crash: ${parentId}`,
          err.message
        );
      }
    }

    // Return success response with calculated stats
    return res.status(200).json({
      projectId: id,
      totalApplications: total,
      inactiveApplications: inactive,
      progress: percentage
    });

  } catch (err) {
    // Catch any unexpected errors in the handler
    console.error("❌ Child handler error:", err.message);

    return res.status(500).send("Child processing failed");
  }
}