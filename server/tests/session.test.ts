import { describe, it, expect, beforeAll, afterAll } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { config } from "../src/config";
import { User } from "../src/models/User.model";
import { Session } from "../src/models/Session.model";

const app = createApp();

describe("24-Hour Session Expiration & Logout", () => {
  const ts = Date.now();
  const email = `session_test_${ts}@example.com`;
  const password = "Password123!";
  let userId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const reg = await request(app).post("/api/auth/register").send({
      name: "Session Test User",
      email,
      password,
    });
    expect(reg.status).toBe(201);
    userId = reg.body.data.user.id;
  });

  afterAll(async () => {
    if (userId) {
      await Session.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
    await disconnectMongoDB();
  });

  it("1. Login issues session tokens with 24h expiration from loginAt", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email,
      password,
    });
    expect(res.status).toBe(200);
    const { token, refreshToken, sessionExpiresAt, serverTime } = res.body.data;
    expect(token).toBeTruthy();
    expect(refreshToken).toBeTruthy();
    expect(sessionExpiresAt).toBeTruthy();
    expect(serverTime).toBeTruthy();

    const decoded = jwt.verify(token, config.jwtSecret) as {
      sid: string;
      sessionExpiresAt: number;
    };
    expect(decoded.sid).toBeTruthy();

    const session = await Session.findById(decoded.sid).lean();
    expect(session).toBeTruthy();
    const diffMs =
      new Date(session!.expiresAt).getTime() -
      new Date(session!.loginAt).getTime();
    expect(diffMs).toBe(config.sessionMaxAgeMs);

    // /api/auth/me returns sessionExpiresAt for UI sync without resetting timer
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.sessionExpiresAt).toBe(
      new Date(session!.expiresAt).toISOString(),
    );
  });

  it("2. Refresh rotates refreshToken without extending original 24h expiresAt", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email,
      password,
    });
    const { token, refreshToken, sessionExpiresAt } = loginRes.body.data;

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.token).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).not.toBe(refreshToken);
    // Original 24h sessionExpiresAt MUST NOT be extended
    expect(refreshRes.body.data.sessionExpiresAt).toBe(sessionExpiresAt);

    // Old rotated refresh token must be rejected
    const reuseRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe("SESSION_EXPIRED");

    // New token works on protected endpoint
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${refreshRes.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(token).not.toBe("");
  });

  it("3. Enforces session expiration on protected APIs & blocks refresh after expiry", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email,
      password,
    });
    const { token, refreshToken } = loginRes.body.data;
    const decoded = jwt.decode(token) as { sid: string };

    // Simulate 24h elapsed by setting session.expiresAt in the past via MongoDB
    await Session.collection.updateOne(
      { _id: decoded.sid as any },
      { $set: { expiresAt: new Date(Date.now() - 5000) } },
    );

    // Protected API must reject even if access JWT signature/exp was still valid
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(401);
    expect(meRes.body.code).toBe("SESSION_EXPIRED");
    expect(meRes.body.message).toBe(
      "Your session has expired. Please login again.",
    );

    const formsRes = await request(app)
      .get("/api/forms")
      .set("Authorization", `Bearer ${token}`);
    expect(formsRes.status).toBe(401);
    expect(formsRes.body.code).toBe("SESSION_EXPIRED");

    // Refresh must also fail once 24h session has expired
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(refreshRes.status).toBe(401);
    expect(refreshRes.body.code).toBe("SESSION_EXPIRED");
    expect(refreshRes.body.message).toBe(
      "Your session has expired. Please login again.",
    );
  });

  it("4. Logout invalidates server-side session and refresh token", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email,
      password,
    });
    const { token, refreshToken } = loginRes.body.data;

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${token}`)
      .send({ refreshToken });
    expect(logoutRes.status).toBe(200);

    // Access token rejected
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(401);

    // Refresh token rejected
    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(refreshRes.status).toBe(401);
  });

  it("5. Respects centralized SESSION_MAX_AGE_MS configuration", async () => {
    const prev = process.env.SESSION_MAX_AGE_MS;
    process.env.SESSION_MAX_AGE_MS = "10000";
    try {
      const loginRes = await request(app).post("/api/auth/login").send({
        email,
        password,
      });
      expect(loginRes.status).toBe(200);
      const { token } = loginRes.body.data;
      const decoded = jwt.verify(token, config.jwtSecret) as {
        sid: string;
        exp: number;
        iat: number;
      };
      // Access token exp is capped to <= 10s session lifetime
      expect(decoded.exp - decoded.iat).toBeLessThanOrEqual(10);
      const session = await Session.findById(decoded.sid).lean();
      expect(
        new Date(session!.expiresAt).getTime() -
          new Date(session!.loginAt).getTime(),
      ).toBe(10000);
    } finally {
      if (prev === undefined) {
        delete process.env.SESSION_MAX_AGE_MS;
      } else {
        process.env.SESSION_MAX_AGE_MS = prev;
      }
    }
  });
});
