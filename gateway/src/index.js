const express = require("express");
const cors = require("cors");
const axios = require("axios");

const app = express();
app.use(cors());

// --- BUG LIVES HERE ---
// Same class of mistake as the Flask tier, but for the NEXT hop:
// the gateway tries to reach the Flask API at localhost, which inside
// the gateway's own container just points back at itself, not the
// "api" service.
const API_URL = process.env.API_URL || "http://localhost:5000";

// --- SECOND BUG LIVES HERE ---
// The app listens on 4000, but docker-compose.yml maps and healthchecks
// port 4001 for this service. The container will run "successfully"
// but nothing outside (or inside, via the mapped port) can reach it.
const PORT = process.env.PORT || 4000;

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "node-gateway" });
});

app.get("/tasks", async (req, res) => {
  try {
    const response = await axios.get(`${API_URL}/api/tasks`);
    res.json(response.data);
  } catch (err) {
    res.status(502).json({
      error: "Failed to reach API service",
      detail: err.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Gateway listening on port ${PORT}`);
});
