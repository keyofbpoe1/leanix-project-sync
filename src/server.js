import express from "express";
import "dotenv/config";

import childHandler from "./child/handler.js";
import parentHandler from "./parent/handler.js";

const app = express();

// ======================================================
// ✅ Middleware
// ======================================================

// Parse JSON bodies (required for webhooks)
app.use(express.json());

// ✅ Request logger (very useful for debugging in Render)
app.use((req, res, next) => {
  console.log(`➡️ ${req.method} ${req.url}`);
  next();
});

// ======================================================
// ✅ Health Check Endpoint (IMPORTANT FOR RENDER)
// ======================================================
app.get("/", (req, res) => {
  res.status(200).send("✅ LeanIX Project Sync Service is running");
});

// ======================================================
// ✅ Webhook Routes
// ======================================================

// Child project webhook (LeanIX should call this)
app.post("/webhook/project-child", childHandler);

// Parent aggregation endpoint (internal use only, but still exposed)
app.post("/webhook/project-parent", parentHandler);

// ======================================================
// ✅ 404 Handler (captures "Not Found" issues)
// ======================================================
app.use((req, res) => {
  console.warn(`❌ Route not found: ${req.method} ${req.url}`);
  res.status(404).send("Not Found");
});

// ======================================================
// ✅ Global Error Handler
// ======================================================
app.use((err, req, res, next) => {
  console.error("❌ Server error:", err.stack || err.message);
  res.status(500).send("Internal Server Error");
});

// ======================================================
// ✅ Server Startup
// ======================================================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});