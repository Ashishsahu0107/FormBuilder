import { Schema, model, Document } from "mongoose";

export interface ISubmissionNote {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

export interface ISubmission extends Document {
  formId: string;
  formVersionId?: string;
  formSlug: string;
  workspaceId: string;
  referenceNumber: string;
  clientSubmissionId?: string;
  normalizedEmail?: string;
  normalizedMobile?: string;
  data: Record<string, unknown>;
  respondent?: {
    userId?: string;
    name?: string;
    email?: string;
  };
  metadata: {
    ipAddress?: string;
    userAgent?: string;
    submittedAt: Date;
  };
  status: "pending" | "reviewed" | "approved" | "rejected";
  isRead: boolean;
  isStarred: boolean;
  isArchived: boolean;
  notes: ISubmissionNote[];
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SubmissionSchema = new Schema<ISubmission>(
  {
    formId: { type: String, required: true, index: true },
    formVersionId: { type: String },
    formSlug: { type: String, required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    referenceNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    clientSubmissionId: { type: String },
    normalizedEmail: { type: String },
    normalizedMobile: { type: String },
    data: { type: Schema.Types.Mixed, required: true },
    respondent: {
      userId: { type: String },
      name: { type: String },
      email: { type: String },
    },
    metadata: {
      ipAddress: { type: String },
      userAgent: { type: String },
      submittedAt: { type: Date, default: Date.now },
    },
    status: {
      type: String,
      enum: ["pending", "reviewed", "approved", "rejected"],
      default: "pending",
    },
    isRead: { type: Boolean, default: false, index: true },
    isStarred: { type: Boolean, default: false, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    notes: {
      type: [
        {
          id: String,
          text: String,
          authorId: String,
          authorName: String,
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

SubmissionSchema.index({ formId: 1, createdAt: -1 });
SubmissionSchema.index({ formId: 1, isArchived: 1, isRead: 1, createdAt: -1 });
SubmissionSchema.index({ formId: 1, isStarred: 1, createdAt: -1 });
SubmissionSchema.index({ workspaceId: 1, createdAt: -1 });
SubmissionSchema.index(
  { formId: 1, clientSubmissionId: 1 },
  { unique: true, sparse: true },
);
SubmissionSchema.index({ formId: 1, normalizedEmail: 1 });
SubmissionSchema.index({ formId: 1, normalizedMobile: 1 });

export const Submission = model<ISubmission>("Submission", SubmissionSchema);
