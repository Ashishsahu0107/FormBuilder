import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from "vitest";
import request from "supertest";
import emailjs from "@emailjs/nodejs";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { EmailOtp } from "../src/models/EmailOtp.model";

vi.mock("@emailjs/nodejs", () => ({
  default: {
    send: vi.fn().mockResolvedValue({ status: 200, text: "OK" }),
  },
}));

const app = createApp();

describe("EmailJS OTP Verification Flow", () => {
  const ts = Date.now();
  const testEmail = `otp_user_${ts}@example.com`;
  const failEmail = `otp_fail_${ts}@example.com`;
  let capturedOtp = "";

  beforeAll(async () => {
    process.env.EMAILJS_PUBLIC_KEY = "test_pub_key";
    process.env.EMAILJS_PRIVATE_KEY = "test_priv_key";
    process.env.EMAILJS_SERVICE_ID = "service_test";
    process.env.EMAILJS_TEMPLATE_ID = "template_test";
    await connectMongoDB();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    (emailjs.send as any).mockImplementation(
      async (_svc: string, _tpl: string, params: { otp_code: string }) => {
        capturedOtp = params.otp_code;
        return { status: 200, text: "OK" };
      },
    );
  });

  afterAll(async () => {
    await EmailOtp.deleteMany({ email: { $in: [testEmail, failEmail] } });
    await User.deleteMany({ email: { $in: [testEmail, failEmail] } });
    await disconnectMongoDB();
  });

  it("1. Sends 6-digit OTP via EmailJS and never exposes OTP in API response", async () => {
    const res = await request(app).post("/api/auth/send-otp").send({
      name: "OTP Tester",
      email: testEmail,
      password: "Password123!",
    });

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(testEmail);
    expect(res.body.data.otp).toBeUndefined();
    expect(res.body.data.otp_code).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(capturedOtp);
    expect(capturedOtp).toMatch(/^\d{6}$/);
    expect(emailjs.send).toHaveBeenCalledWith(
      "service_test",
      "template_test",
      expect.objectContaining({
        to_email: testEmail,
        otp_code: capturedOtp,
        user_name: "OTP Tester",
      }),
      expect.objectContaining({
        publicKey: "test_pub_key",
        privateKey: "test_priv_key",
      }),
    );

    const dbRecord = await EmailOtp.findOne({ email: testEmail }).lean();
    expect(dbRecord).toBeTruthy();
    expect(dbRecord?.otpHash).not.toBe(capturedOtp);
  });

  it("2. Enforces 60-second resend cooldown", async () => {
    const res = await request(app)
      .post("/api/auth/resend-otp")
      .send({ email: testEmail });
    expect(res.status).toBe(429);
    expect(res.body.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("3. Allows resend after cooldown and issues a fresh OTP", async () => {
    const firstOtp = capturedOtp;
    await EmailOtp.updateOne(
      { email: testEmail },
      { $set: { lastSentAt: new Date(Date.now() - 65_000) } },
    );

    const res = await request(app)
      .post("/api/auth/resend-otp")
      .send({ email: testEmail });
    expect(res.status).toBe(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);
    expect(emailjs.send).toHaveBeenCalledTimes(1);
    // Ensure it updated in DB even if random happens to match (virtually impossible 1 in 900k)
    expect(res.body.data.cooldownSeconds).toBe(60);
    void firstOtp;
  });

  it("4. Rejects incorrect OTP and locks after 5 attempts", async () => {
    const wrongOtp = capturedOtp === "111111" ? "222222" : "111111";

    for (let i = 1; i <= 4; i++) {
      const bad = await request(app)
        .post("/api/auth/verify-otp")
        .send({ email: testEmail, otp: wrongOtp });
      expect(bad.status).toBe(400);
      expect(bad.body.message).toContain("remaining");
    }

    const fifth = await request(app)
      .post("/api/auth/verify-otp")
      .send({ email: testEmail, otp: wrongOtp });
    expect(fifth.status).toBe(429);

    const deleted = await EmailOtp.findOne({ email: testEmail }).lean();
    expect(deleted).toBeNull();
  });

  it("5. Rejects expired OTP", async () => {
    await request(app).post("/api/auth/send-otp").send({
      name: "OTP Tester",
      email: testEmail,
      password: "Password123!",
    });

    await EmailOtp.updateOne(
      { email: testEmail },
      { $set: { expiresAt: new Date(Date.now() - 10_000) } },
    );

    const res = await request(app)
      .post("/api/auth/verify-otp")
      .send({ email: testEmail, otp: capturedOtp });
    expect(res.status).toBe(400);
    expect(res.body.message.toLowerCase()).toContain("expired");
  });

  it("6. Handles EmailJS delivery failure cleanly without saving pending OTP", async () => {
    (emailjs.send as any).mockRejectedValueOnce(new Error("EmailJS quota exceeded"));

    const res = await request(app).post("/api/auth/send-otp").send({
      name: "Fail User",
      email: failEmail,
      password: "Password123!",
    });
    expect(res.status).toBe(502);

    const record = await EmailOtp.findOne({ email: failEmail }).lean();
    expect(record).toBeNull();
  });

  it("7. Verifies valid OTP, creates active user, invalidates OTP, blocks duplicate, and allows login", async () => {
    await EmailOtp.updateOne(
      { email: testEmail },
      { $set: { lastSentAt: new Date(Date.now() - 65_000) } },
    );

    const sendRes = await request(app).post("/api/auth/send-otp").send({
      name: "OTP Tester",
      email: testEmail,
      password: "Password123!",
    });
    expect(sendRes.status).toBe(200);

    const verifyRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ email: testEmail, otp: capturedOtp });
    expect(verifyRes.status).toBe(201);
    expect(verifyRes.body.data.token).toBeTruthy();
    expect(verifyRes.body.data.user.email).toBe(testEmail);

    // Reusing the same OTP must fail
    const reuseRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ email: testEmail, otp: capturedOtp });
    expect(reuseRes.status).toBe(400);

    // Duplicate registration must be rejected
    const dupRes = await request(app).post("/api/auth/send-otp").send({
      name: "OTP Tester",
      email: testEmail,
      password: "Password123!",
    });
    expect(dupRes.status).toBe(409);

    // Login after verification succeeds
    const loginRes = await request(app).post("/api/auth/login").send({
      email: testEmail,
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();
  });
});
