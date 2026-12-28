import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface ISession {
  _id: string;
  userId: string;
  refreshTokenHash: string;
  loginAt: Date;
  expiresAt: Date;
  lastRefreshedAt?: Date;
  revokedAt?: Date | null;
  revokedReason?: string | null;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    _id: { type: String, default: () => uuidv4() },
    userId: { type: String, ref: "User", required: true, index: true },
    refreshTokenHash: { type: String, required: true, index: true },
    loginAt: { type: Date, required: true, immutable: true },
    expiresAt: { type: Date, required: true, immutable: true, index: true },
    lastRefreshedAt: { type: Date },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, default: null },
    ipAddress: { type: String },
    userAgent: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

sessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });

export const Session = mongoose.model<ISession>("Session", sessionSchema);
