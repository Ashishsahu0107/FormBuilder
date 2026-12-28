import { Schema, model } from "mongoose";

export interface IPlatformSettings {
  _id: string;
  platformName: string;
  logoUrl?: string;
  faviconUrl?: string;
  allowRegistration: boolean;
  maintenanceMode: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  encryptedSmtpPass?: string;
  maxUploadSizeMB: number;
  seoTitle?: string;
  seoDescription?: string;
  stripePublicKey?: string;
  encryptedStripeSecret?: string;
  encryptedStripeWebhookSecret?: string;
  razorpayKeyId?: string;
  encryptedRazorpaySecret?: string;
  encryptedRazorpayWebhookSecret?: string;
  auditRetention?: {
    retentionDays: number;
    archiveAfterDays: number;
    autoArchiveEnabled: boolean;
  };
  updatedAt: Date;
}

const PlatformSettingsSchema = new Schema<IPlatformSettings>(
  {
    _id: { type: String, default: "global" },
    platformName: { type: String, default: "FormBuilder SaaS" },
    logoUrl: { type: String },
    faviconUrl: { type: String },
    allowRegistration: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    smtpHost: { type: String },
    smtpPort: { type: Number },
    smtpUser: { type: String },
    encryptedSmtpPass: { type: String },
    maxUploadSizeMB: { type: Number, default: 10 },
    seoTitle: { type: String, default: "FormBuilder — Enterprise Form Platform" },
    seoDescription: { type: String },
    auditRetention: {
      type: {
        retentionDays: { type: Number, default: 365 },
        archiveAfterDays: { type: Number, default: 90 },
        autoArchiveEnabled: { type: Boolean, default: true },
      },
      default: {
        retentionDays: 365,
        archiveAfterDays: 90,
        autoArchiveEnabled: true,
      },
    },
    stripePublicKey: { type: String },
    encryptedStripeSecret: { type: String },
    encryptedStripeWebhookSecret: { type: String },
    razorpayKeyId: { type: String },
    encryptedRazorpaySecret: { type: String },
    encryptedRazorpayWebhookSecret: { type: String },
  },
  { timestamps: true },
);

export const PlatformSettings = model<IPlatformSettings>(
  "PlatformSettings",
  PlatformSettingsSchema,
);
