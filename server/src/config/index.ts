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

export const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv,
  jwtSecret: rawJwtSecret || "dev-only-jwt-secret-change-in-env",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
};
