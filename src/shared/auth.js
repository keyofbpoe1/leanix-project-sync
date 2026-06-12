// Import axios for making HTTP requests
import axios from "axios";

// Load environment variables from .env file into process.env
import "dotenv/config";

// ✅ Named export for reusability across the app
export async function getAccessToken() {
  // Send POST request to LeanIX OAuth endpoint to retrieve an access token
  const res = await axios.post(
    // Construct the token URL using environment configuration
    `${process.env.LEANIX_BASE_URL}/services/mtm/v1/oauth2/token`,

    // Request body (URL-encoded format required by OAuth2)
    new URLSearchParams({
      grant_type: "client_credentials", // OAuth grant type (machine-to-machine auth)
      client_id: process.env.LEANIX_CLIENT_ID, // API client ID from env
      client_secret: process.env.LEANIX_CLIENT_SECRET // API secret from env
    }),

    {
      headers: {
        // Specify content type required for OAuth token requests
        "Content-Type": "application/x-www-form-urlencoded"
      }
    }
  );

  // Return the access token from the response
  // This token is used to authenticate subsequent API/GraphQL requests
  return res.data.access_token;
}