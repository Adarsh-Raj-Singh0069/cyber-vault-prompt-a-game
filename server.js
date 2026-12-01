require("dotenv").config();
const express = require("express");
const path = require("path");
const mysql = require("mysql2/promise");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "cyber_vault",
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

function cleanUsername(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function validateResult(body) {
  const username = cleanUsername(body.username);
  const score = Number(body.score);
  const completionTime = Number(body.completion_time);
  const levelReached = Number(body.level_reached);
  const accuracy = Number(body.accuracy);

  if (username.length < 3 || username.length > 20) return { error: "Username must be 3-20 characters." };
  if (!/^[a-zA-Z0-9 _.-]+$/.test(username)) return { error: "Username contains unsupported characters." };
  if (!Number.isInteger(score) || score < 0 || score > 100000) return { error: "Invalid score." };
  if (!Number.isInteger(completionTime) || completionTime < 1 || completionTime > 3600) return { error: "Invalid completion time." };
  if (!Number.isInteger(levelReached) || levelReached < 1 || levelReached > 5) return { error: "Invalid level reached." };
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) return { error: "Invalid accuracy." };

  return { username, score, completionTime, levelReached, accuracy: Number(accuracy.toFixed(2)) };
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "offline" });
  }
});

app.post("/api/game-result", async (req, res) => {
  const result = validateResult(req.body);
  if (result.error) return res.status(400).json({ success: false, message: result.error });

  try {
    const [insert] = await pool.execute(
      `INSERT INTO game_results
       (username, score, completion_time, level_reached, accuracy)
       VALUES (?, ?, ?, ?, ?)`,
      [result.username, result.score, result.completionTime, result.levelReached, result.accuracy]
    );
    res.status(201).json({
      success: true,
      message: "Game result saved successfully",
      id: insert.insertId
    });
  } catch (error) {
    console.error("Database insert failed:", error.message);
    res.status(503).json({
      success: false,
      message: "Leaderboard is temporarily offline. Your game result could not be saved."
    });
  }
});

app.get("/api/leaderboard", async (_req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT id, username, score, completion_time, level_reached, accuracy, created_at
       FROM game_results
       ORDER BY score DESC, completion_time ASC, created_at ASC
       LIMIT 10`
    );
    res.json({ success: true, players: rows });
  } catch (error) {
    console.error("Leaderboard query failed:", error.message);
    res.status(503).json({
      success: false,
      message: "LEADERBOARD OFFLINE. Your game is still playable. Please try again later."
    });
  }
});

app.get("/api/leaderboard/:username", async (req, res) => {
  const username = cleanUsername(req.params.username);
  if (username.length < 3 || username.length > 20) {
    return res.status(400).json({ success: false, message: "Invalid username." });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT id, username, score, completion_time, level_reached, accuracy, created_at
       FROM game_results
       WHERE username = ?
       ORDER BY score DESC, completion_time ASC, created_at ASC`,
      [username]
    );
    res.json({ success: true, results: rows });
  } catch (error) {
    console.error("Player lookup failed:", error.message);
    res.status(503).json({ success: false, message: "Leaderboard is offline." });
  }
});

app.use((req, res, next) => {
  if (req.method === "GET" && !req.path.startsWith("/api/")) {
    return res.sendFile(path.join(__dirname, "public", "index.html"));
  }
  next();
});

app.listen(PORT, () => {
  console.log(`\nCYBER VAULT online: http://localhost:${PORT}`);
  console.log("Press Ctrl+C to stop the server.\n");
});
