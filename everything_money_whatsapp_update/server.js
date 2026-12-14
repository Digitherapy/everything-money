// Express starter for protected WhatsApp invitations.
// Paid invitation URLs belong in server environment variables, never in public HTML/JS.
import express from "express";
import session from "express-session";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(helmet());
app.use(express.json());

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

// TODO: Replace this demonstration guard with your real authentication/session lookup.
function requireSignedIn(req, res, next) {
  if (!req.session.userId) return res.status(401).send("Please sign in first.");
  next();
}

// TODO: Read current entitlement from your database, not from a browser-supplied value.
async function requireActiveTier(tier, req, res, next) {
  // Replace with database lookup for req.session.userId and active, unexpired membership.
  const activeTier = req.session.membershipTier; // demonstration only; never trust a client-set value
  const allowed = tier === "standard"
    ? ["standard", "premium"].includes(activeTier)
    : activeTier === "premium";
  if (!allowed) return res.status(403).send("An active eligible membership is required.");
  next();
}

app.get("/community/free", (req, res) => {
  const link = process.env.WHATSAPP_FREE_URL;
  if (!link) return res.status(503).send("Free community invitation is not configured.");
  res.redirect(302, link);
});

app.get("/community/standard", requireSignedIn, (req, res, next) =>
  requireActiveTier("standard", req, res, next), (req, res) => {
    const link = process.env.WHATSAPP_STANDARD_URL;
    if (!link) return res.status(503).send("Standard invitation is not configured.");
    res.redirect(302, link);
  });

app.get("/community/premium", requireSignedIn, (req, res, next) =>
  requireActiveTier("premium", req, res, next), (req, res) => {
    const link = process.env.WHATSAPP_PREMIUM_URL;
    if (!link) return res.status(503).send("Premium invitation is not configured.");
    res.redirect(302, link);
  });

app.get("/membership/:tier", (req, res) => {
  res.status(501).send("Membership registration and secure payment checkout will be connected in the next development stage.");
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Everything Money server listening on 0.0.0.0:${port}`));
