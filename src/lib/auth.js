import crypto from "node:crypto";

const sessions = new Map();

export function createSession(userId) {
  const token = crypto.randomBytes(24).toString("hex");
  sessions.set(token, { userId, createdAt: Date.now() });
  return token;
}

export function getUserIdFromToken(token) {
  const found = sessions.get(token);
  return found ? found.userId : null;
}

export function clearSession(token) {
  sessions.delete(token);
}

export function readBearerToken(headers) {
  const raw = headers.authorization || "";
  if (!raw.startsWith("Bearer ")) return null;
  return raw.slice("Bearer ".length).trim();
}
