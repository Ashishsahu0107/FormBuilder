import mongoose, { Schema, Document } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IForm {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  category?: string;
  tags: string[];
  workspaceId: string;
  theme: string;
  themeConfig?: Record<string, unknown>;
  views: number;
  publicId?: string;
  publishedAt?: Date;
  scheduledAt?: Date;
  expiresAt?: Date;
  maxResponses?: number;
  responseCount: number;
  isPaused: boolean;
  isSuspended?: boolean;
  isReported?: boolean;
  reportedCount?: number;
  publishingSettings?: {
    allowMultipleResponses?: boolean;
    requireAuth?: boolean;
    notifyOnSubmission?: boolean;
    notificationEmail?: string;
    webhookUrl?: string;
    dailySummary?: boolean;
  };
  accessControl?: {
    passwordHash?: string;
    hasPassword?: boolean;
    allowedDomains?: string[];
    unavailableMessage?: string;
    honeypotEnabled?: boolean;
    captchaEnabled?: boolean;
    captchaProvider?: "turnstile" | "custom";
    captchaSiteKey?: string;
  };
  saveAndContinue?: {
    enabled?: boolean;
    expiryDays?: number;
  };
  qrSettings?: {
    enabled: boolean;
    token: string;
    scanCount: number;
    lastScannedAt?: Date;
    fgColor?: string;
    bgColor?: string;
    size?: number;
    logoUrl?: string;
    posterTitle?: string;
    posterSubtitle?: string;
  };
  expirySettings?: {
    mode: "never" | "date" | "duration";
    expiresAt?: Date;
    durationValue?: number;
    durationUnit?: "hours" | "days";
    closedMessage?: string;
    manuallyReopenedAt?: Date;
  };
  duplicatePrevention?: {
    mode: "none" | "email" | "mobile" | "both";
    message?: string;
    requireVerification?: boolean;
  };
  offlineSettings?: {
    enabled: boolean;
    maxCachedDays?: number;
  };
  printSettings?: Record<string, unknown>;
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "UNDER_REVIEW"
    | "APPROVED"
    | "REJECTED"
    | "PUBLISHED"
    | "ACTIVE"
    | "DEACTIVATED"
    | "ARCHIVED";
  currentVersionId?: string;
  createdBy: string;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const formSchema = new Schema<IForm>(
  {
    _id: { type: String, default: () => uuidv4() },
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String },
    category: { type: String },
    tags: { type: [String], default: [] },
    workspaceId: { type: String, default: "default", index: true },
    theme: { type: String, default: "default" },
    themeConfig: { type: Schema.Types.Mixed },
    views: { type: Number, default: 0 },
    publicId: { type: String, sparse: true, unique: true },
    publishedAt: { type: Date },
    scheduledAt: { type: Date },
    expiresAt: { type: Date },
    maxResponses: { type: Number },
    responseCount: { type: Number, default: 0 },
    isPaused: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false, index: true },
    isReported: { type: Boolean, default: false, index: true },
    reportedCount: { type: Number, default: 0 },
    publishingSettings: {
      type: {
        allowMultipleResponses: { type: Boolean, default: true },
        requireAuth: { type: Boolean, default: false },
        notifyOnSubmission: { type: Boolean, default: true },
        notificationEmail: { type: String },
        webhookUrl: { type: String },
        dailySummary: { type: Boolean, default: false },
      },
      default: {},
    },
    accessControl: {
      type: {
        passwordHash: { type: String },
        hasPassword: { type: Boolean, default: false },
        allowedDomains: { type: [String], default: [] },
        unavailableMessage: { type: String },
        honeypotEnabled: { type: Boolean, default: true },
        captchaEnabled: { type: Boolean, default: false },
        captchaProvider: { type: String, default: "turnstile" },
        captchaSiteKey: { type: String },
      },
      default: {},
    },
    saveAndContinue: {
      type: {
        enabled: { type: Boolean, default: false },
        expiryDays: { type: Number, default: 7 },
      },
      default: {},
    },
    qrSettings: {
      type: {
        enabled: { type: Boolean, default: true },
        token: { type: String, default: () => uuidv4().replace(/-/g, "").slice(0, 16) },
        scanCount: { type: Number, default: 0 },
        lastScannedAt: { type: Date },
        fgColor: { type: String, default: "#111827" },
        bgColor: { type: String, default: "#ffffff" },
        size: { type: Number, default: 320 },
        logoUrl: { type: String },
        posterTitle: { type: String },
        posterSubtitle: { type: String },
      },
      default: () => ({
        enabled: true,
        token: uuidv4().replace(/-/g, "").slice(0, 16),
        scanCount: 0,
        fgColor: "#111827",
        bgColor: "#ffffff",
        size: 320,
      }),
    },
    expirySettings: {
      type: {
        mode: { type: String, enum: ["never", "date", "duration"], default: "never" },
        expiresAt: { type: Date },
        durationValue: { type: Number },
        durationUnit: { type: String, enum: ["hours", "days"], default: "days" },
        closedMessage: { type: String },
        manuallyReopenedAt: { type: Date },
      },
      default: { mode: "never" },
    },
    duplicatePrevention: {
      type: {
        mode: { type: String, enum: ["none", "email", "mobile", "both"], default: "none" },
        message: { type: String },
        requireVerification: { type: Boolean, default: false },
      },
      default: { mode: "none", requireVerification: false },
    },
    offlineSettings: {
      type: {
        enabled: { type: Boolean, default: true },
        maxCachedDays: { type: Number, default: 7 },
      },
      default: { enabled: true, maxCachedDays: 7 },
    },
    printSettings: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: [
        "DRAFT",
        "SUBMITTED",
        "UNDER_REVIEW",
        "APPROVED",
        "REJECTED",
        "PUBLISHED",
        "ACTIVE",
        "DEACTIVATED",
        "ARCHIVED",
      ],
      default: "DRAFT",
    },
    currentVersionId: { type: String, ref: "FormVersion" },
    createdBy: { type: String, ref: "User", required: true },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

formSchema.index({ createdBy: 1, deletedAt: 1, updatedAt: -1 });
formSchema.index({ createdBy: 1, deletedAt: 1, status: 1 });
formSchema.index({ status: 1, deletedAt: 1 });

export const Form = mongoose.model<IForm>("Form", formSchema);
