const nodeEnv = process.env.NODE_ENV || "development";
const rawJwtSecret = process.env.JWT_SECRET;

if (
  nodeEnv === "production" &&
  (!rawJwtSecret || rawJwtSecret === "changeme-super-secret")
) {
  throw new Error(
    "FATAL: JWT_SECRET environment variable must be set to a strong secret in production.",
  );
}

if (
  nodeEnv !== "test" &&
  (!rawJwtSecret || rawJwtSecret === "changeme-super-secret")
) {
  console.warn(
    "[Security Warning] JWT_SECRET is not set or uses the default value. Set a strong JWT_SECRET in .env.",
  );
}

function parseDurationToSeconds(raw: string, fallbackSeconds: number): number {
  const trimmed = raw.trim();
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)?$/i.exec(trimmed);
  if (!match) return fallbackSeconds;
  const value = parseFloat(match[1]);
  const unit = (match[2] || "s").toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 0.001,
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  const seconds = Math.floor(value * (multipliers[unit] ?? 1));
  return Number.isFinite(seconds) && seconds > 0 ? seconds : fallbackSeconds;
}

const sessionDurationHours = parseFloat(
  process.env.SESSION_DURATION_HOURS || "24",
);
const defaultSessionMaxAgeMs =
  (Number.isFinite(sessionDurationHours) && sessionDurationHours > 0
    ? sessionDurationHours
    : 24) *
  60 *
  60 *
  1000;
const envSessionMaxAgeMs = process.env.SESSION_MAX_AGE_MS
  ? parseInt(process.env.SESSION_MAX_AGE_MS, 10)
  : NaN;
const sessionMaxAgeMs =
  Number.isFinite(envSessionMaxAgeMs) && envSessionMaxAgeMs > 0
    ? envSessionMaxAgeMs
    : defaultSessionMaxAgeMs;

const accessTokenExpiresIn = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const accessTokenTtlSeconds = parseDurationToSeconds(
  accessTokenExpiresIn,
  15 * 60,
);

export const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv,
  jwtSecret: rawJwtSecret || "dev-only-jwt-secret-change-in-env",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "24h",
  sessionDurationHours:
    Number.isFinite(sessionDurationHours) && sessionDurationHours > 0
      ? sessionDurationHours
      : 24,
  sessionMaxAgeMs,
  accessTokenExpiresIn,
  accessTokenTtlSeconds,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
};
