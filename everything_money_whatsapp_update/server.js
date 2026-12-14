// Everything Money web server.
import express from "express";
import session from "express-session";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "script-src": ["'self'", "https://esm.sh"],
      "connect-src": ["'self'", "https://*.supabase.co", "https://esm.sh"]
    }
  }
}));
app.use(express.json());

// Public Supabase browser settings. The publishable/anon key is designed for browser use;
// database access must still be protected by Supabase Row Level Security policies.
app.get("/api/config", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ""
  });
});

// Lightweight health endpoint for Render deployment checks.
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use(express.static(path.join(__dirname, "public")));
app.use(session({
  name: "em.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 1000 }
}));


// Serve Free learning content only after validating the Supabase session and membership.
app.get("/api/roadmaps/personal-budgeting", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const anonKey = process.env.SUPABASE_ANON_KEY || "";
  if (!token) return res.status(401).json({ error: "Please log in to access this roadmap." });
  if (!supabaseUrl || !anonKey) return res.status(503).json({ error: "Member access is not configured." });

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
    });
    if (!authResponse.ok) return res.status(401).json({ error: "Your sign-in session is invalid. Please log in again." });
    const user = await authResponse.json();

    const query = new URLSearchParams({
      select: "membership_tier,membership_status,expiry_date",
      user_id: `eq.${user.id}`
    });
    const membershipResponse = await fetch(`${supabaseUrl}/rest/v1/memberships?${query}`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
    });
    if (!membershipResponse.ok) return res.status(403).json({ error: "We could not verify your membership." });
    const memberships = await membershipResponse.json();
    const membership = memberships[0];
    if (!membership || membership.membership_status !== "active" ||
        (membership.expiry_date && new Date(membership.expiry_date) < new Date())) {
      return res.status(403).json({ error: "An active membership is required to view this roadmap." });
    }

    const html = await readFile(path.join(__dirname, "roadmaps", "personal-budgeting.html"), "utf8");
    return res.json({ html });
  } catch (error) {
    console.error("Personal Budgeting roadmap access error:", error);
    return res.status(500).json({ error: "The lesson could not be loaded. Please try again." });
  }
});

// Paid community routes remain unavailable until server-side authentication and
// verified membership entitlements are connected. Do not trust browser-supplied tiers.
function requireSignedIn(req, res, next) {
  if (!req.session.userId) return res.status(401).send("Please sign in first.");
  next();
}

async function requireActiveTier(tier, req, res, next) {
  return res.status(503).send("Paid membership access is not activated yet.");
}

app.get("/community/free", (req, res) => {
  const link = process.env.WHATSAPP_FREE_URL;
  if (!link) return res.status(503).send("Free community invitation is not configured.");
  res.redirect(302, link);
});

app.get("/community/standard", requireSignedIn, (req, res, next) =>
  requireActiveTier("standard", req, res, next), (req, res) => {
    res.status(503).send("Paid membership access is not activated yet.");
  });

app.get("/community/premium", requireSignedIn, (req, res, next) =>
  requireActiveTier("premium", req, res, next), (req, res) => {
    res.status(503).send("Paid membership access is not activated yet.");
  });

app.get("/membership/:tier", (req, res) => {
  res.status(501).send("Secure membership checkout will be connected in a later stage.");
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Everything Money server listening on 0.0.0.0:${port}`));
