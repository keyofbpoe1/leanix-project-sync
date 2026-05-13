import axios from "axios";
import "dotenv/config";

// ✅ Named export
export async function getAccessToken() {
  const res = await axios.post(
    `${process.env.LEANIX_BASE_URL}/services/mtm/v1/oauth2/token`,
    new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.LEANIX_CLIENT_ID,
      client_secret: process.env.LEANIX_CLIENT_SECRET
    }),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      }
    }
  );

  return res.data.access_token;
}