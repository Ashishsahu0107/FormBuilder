import { Schema, model, Document } from "mongoose";

export type AuditModule =
  | "auth"
  | "forms"
  | "form_builder"
  | "publishing"
  | "access"
  | "submissions"
  | "payments"
  | "data_transfer"
  | "team"
  | "automations"
  | "admin"
  | "security";

export interface IAuditLog extends Document {
  userId?: string;
  actorEmail?: string;
  tenantId: string;
  module: AuditModule;
  action: string;
  resource: string;
  resourceId?: string;
  formId?: string;
  description: string;
  status: "success" | "failure";
  severity: "info" | "warning" | "critical";
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  archived: boolean;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: String, index: true },
    actorEmail: { type: String },
    tenantId: { type: String, default: "default", index: true },
    module: { type: String, default: "forms", index: true },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    resourceId: { type: String, index: true },
    formId: { type: String, index: true },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["success", "failure"],
      default: "success",
      index: true,
    },
    severity: {
      type: String,
      enum: ["info", "warning", "critical"],
      default: "info",
      index: true,
    },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    details: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
    userAgent: { type: String },
    archived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

AuditLogSchema.index({ tenantId: 1, createdAt: -1 });
AuditLogSchema.index({ userId: 1, createdAt: -1 });
AuditLogSchema.index({ module: 1, action: 1, createdAt: -1 });
AuditLogSchema.index({ formId: 1, createdAt: -1 });
AuditLogSchema.index({ severity: 1, status: 1, createdAt: -1 });

export const AuditLog = model<IAuditLog>("AuditLog", AuditLogSchema);
