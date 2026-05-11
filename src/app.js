import express from "express";
import session from "express-session";
import cors from "cors";
import bcrypt from "bcryptjs";
import { getAlertById, listAlerts, patchAlert, statsAlerts } from "./alertsRepo.js";

export function createApp({ db, corsOrigin, sessionSecret, isProd }) {
  const app = express();
  app.set("trust proxy", 1);

  app.use(
    cors({
      origin: corsOrigin.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json());

  app.use(
    session({
      name: "soc.sid",
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  );

  function requireAuth(req, res, next) {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    next();
  }

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/login", (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: "username and password required" });
    }
    const user = db
      .prepare("SELECT id, username, password_hash FROM users WHERE username = ?")
      .get(username);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ ok: true, username: user.username });
  });

  app.post("/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("soc.sid", {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
      });
      res.json({ ok: true });
    });
  });

  app.get("/me", (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    res.json({ id: req.session.userId, username: req.session.username });
  });

  app.get("/alerts/stats", requireAuth, (_req, res) => {
    res.json(statsAlerts(db));
  });

  app.get("/alerts", requireAuth, (req, res) => {
    res.json(listAlerts(db, req.query));
  });

  app.get("/alerts/:id", requireAuth, (req, res) => {
    const row = getAlertById(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  });

  app.patch("/alerts/:id", requireAuth, (req, res) => {
    const { status, severity, assignee } = req.body || {};
    const allowedStatus = new Set(["new", "investigating", "resolved", "false_positive"]);
    const allowedSeverity = new Set(["critical", "high", "medium", "low", "info"]);
    const patch = {};
    if (status !== undefined) {
      if (!allowedStatus.has(status)) return res.status(400).json({ error: "invalid status" });
      patch.status = status;
    }
    if (severity !== undefined) {
      if (!allowedSeverity.has(severity)) return res.status(400).json({ error: "invalid severity" });
      patch.severity = severity;
    }
    if (assignee !== undefined) {
      patch.assignee = assignee === "" ? null : assignee;
    }
    const row = patchAlert(db, req.params.id, patch);
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
