import axios from "axios";

// ✅ Named export
export async function runGraphQL(query, variables, token) {
  const res = await axios.post(
    `${process.env.LEANIX_BASE_URL}/services/pathfinder/v1/graphql`,
    { query, variables },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    }
  );

  // Handle GraphQL errors (LeanIX returns 200 even on failure)
  if (res.data.errors) {
    console.error(JSON.stringify(res.data.errors, null, 2));
    throw new Error("GraphQL failed");
  }

  return res.data.data;
}