import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IEmailOtp {
  _id: string;
  email: string;
  name: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  lastSentAt: Date;
  expiresAt: Date;
  recordExpiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const emailOtpSchema = new Schema<IEmailOtp>(
  {
    _id: { type: String, default: () => uuidv4() },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    lastSentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    recordExpiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

emailOtpSchema.index({ recordExpiresAt: 1 }, { expireAfterSeconds: 0 });

export const EmailOtp = mongoose.model<IEmailOtp>("EmailOtp", emailOtpSchema);
