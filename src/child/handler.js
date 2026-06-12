import { getAccessToken } from "../shared/auth.js";
import { runGraphQL } from "../shared/graphql.js";
import { isThrottled } from "../shared/debounce.js";
import { isLoopRequest, hasProgressChanged } from "../shared/guards.js";
import { calculateInactiveStats } from "./calculations.js";

import parentHandler from "../parent/handler.js";

export default async function handler(req, res) {
  try {
    // ✅ Loop prevention
    if (isLoopRequest(req)) {
      return res.status(200).send("Loop prevented");
    }

    const id = req.body?.factSheet?.id;

    if (!id) {
      return res.status(400).send("Missing Fact Sheet ID");
    }

    // ✅ Debounce
    if (isThrottled(id)) {
      return res.status(200).send("Throttled");
    }

    const token = await getAccessToken();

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

    const { factSheet: project } =
      await runGraphQL(query, { id }, token);

    if (!project) {
      return res.status(200).send("Not a Project");
    }

    // ✅ Skip if auto calculation is disabled
    if (project.useAutocompCalc === "No") {
      return res.status(200).send("Auto calc disabled");
    }

    const { total, inactive, percentage } =
      calculateInactiveStats(project);

    const current =
      project?.projectStatus?.edges?.[0]?.node?.progress;

    if (!hasProgressChanged(current, percentage)) {
      return res.status(200).send("No change");
    }

    const today = new Date().toISOString().split("T")[0];

    const value = JSON.stringify({
      date: today,
      description: `${inactive} of ${total} applications (${percentage}%) completed`,
      progress: percentage
    });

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
          { op: "replace", path: "/projectStatus", value }
        ]
      },
      token
    );

    console.log(`✅ Child updated: ${id} (${percentage}%)`);

    // ✅ Parent propagation
    const parents = project?.relToParent?.edges ?? [];

    for (const edge of parents) {
      const parentId = edge?.node?.factSheet?.id;
      if (!parentId) continue;

      try {
        console.log(`🔁 Triggering parent: ${parentId}`);

        const result = await parentHandler(
          {
            body: { factSheet: { id: parentId } },
            internalCall: true,
            headers: {
              "x-webhook-source": "project-updater"
            }
          },
          {
            status: () => ({
              send: () => {},
              json: () => {}
            })
          }
        );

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
        console.error(
          `❌ Parent crash: ${parentId}`,
          err.message
        );
      }
    }

    return res.status(200).json({
      projectId: id,
      totalApplications: total,
      inactiveApplications: inactive,
      progress: percentage
    });

  } catch (err) {
    console.error("❌ Child handler error:", err.message);
    return res.status(500).send("Child processing failed");
  }
}