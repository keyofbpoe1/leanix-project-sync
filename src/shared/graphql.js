// Import axios for making HTTP requests
import axios from "axios";

// ✅ Named export for reuse across the codebase
export async function runGraphQL(query, variables, token) {
  // Send POST request to LeanIX GraphQL endpoint
  const res = await axios.post(
    // Construct endpoint URL from environment variable
    `${process.env.LEANIX_BASE_URL}/services/pathfinder/v1/graphql`,

    // GraphQL payload: query string + variables object
    { query, variables },

    {
      headers: {
        // Include Bearer token for authentication
        Authorization: `Bearer ${token}`,

        // Specify JSON payload format
        "Content-Type": "application/json"
      }
    }
  );

  // ✅ Handle GraphQL errors:
  // Note: GraphQL APIs (including LeanIX) often return HTTP 200
  // even when the query fails, so errors must be checked manually
  if (res.data.errors) {
    // Log full error details for debugging
    console.error(JSON.stringify(res.data.errors, null, 2));

    // Throw an error to stop execution upstream
    throw new Error("GraphQL failed");
  }

  // Return only the "data" portion of the GraphQL response
  return res.data.data;
}