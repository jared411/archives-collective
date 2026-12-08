// Shared helpers for the Archives Collective API (Vercel serverless functions).
const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");

const COOKIE = "ac_admin";
const SESSION_SECONDS = 60 * 60 * 12; // 12 hours

// One connection helper for every function. DATABASE_URL is set in Vercel.
function db() {
  if (!process.env.DATABASE_URL) throw Object.assign(new Error("DATABASE_URL is not set"), { status: 500 });
  return neon(process.env.DATABASE_URL);
}

function sign(payload) {
  return crypto.createHmac("sha256", process.env.SESSION_SECRET || "").update(payload).digest("base64url");
}

function sessionCookie() {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${COOKIE}=${exp}.${sign(String(exp))}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}

function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

function isAdmin(req) {
  if (!process.env.SESSION_SECRET) return false;
  const m = (req.headers.cookie || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig) return false;
  if (Number(payload) < Math.floor(Date.now() / 1000)) return false;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

function passwordOk(input) {
  const expected = Buffer.from(process.env.ADMIN_PASSWORD || "");
  const given = Buffer.from(String(input || ""));
  if (!expected.length || expected.length !== given.length) return false;
  return crypto.timingSafeEqual(expected, given);
}

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(body));
}

// Turns a thrown error into a clear JSON reply (no internal details leak to the browser)
function fail(res, err) {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  return send(res, status, { error: status >= 500 ? "Something went wrong. Please try again." : err.message });
}

module.exports = { db, isAdmin, passwordOk, sessionCookie, clearCookie, send, fail };
