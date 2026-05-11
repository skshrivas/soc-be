import dotenv from "dotenv";

dotenv.config();
import { openDb, ensureAnalystUser } from "./db.js";
import { createApp } from "./app.js";

const PORT = parseInt(process.env.PORT || "4000", 10);
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:3000";
const sessionSecret = process.env.SESSION_SECRET || "dev-only-change-in-production";
const isProd = process.env.NODE_ENV === "production";

const db = openDb();
const seedUser = process.env.SEED_USERNAME || "analyst";
const seedPass = process.env.SEED_PASSWORD || "changeme";
ensureAnalystUser(db, seedUser, seedPass);

const app = createApp({ db, corsOrigin, sessionSecret, isProd });

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
  console.log(`CORS origin(s): ${corsOrigin}`);
});
