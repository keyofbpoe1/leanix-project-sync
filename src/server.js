import express from "express";
import childHandler from "./child/handler.js";
import parentHandler from "./parent/handler.js";

const app = express();
app.use(express.json());

// Separate endpoints for clarity
app.post("/webhook/project-child", childHandler);
app.post("/webhook/project-parent", parentHandler);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});