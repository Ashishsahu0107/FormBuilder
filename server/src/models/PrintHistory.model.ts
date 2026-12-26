import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IPrintHistory {
  _id: string;
  formId: string;
  formTitle?: string;
  workspaceId: string;
  userId: string;
  userName?: string;
  submissionId?: string;
  action: "pdf_export" | "print_preview" | "direct_print";
  mode: "blank" | "filled";
  paperSize: string;
  layoutType?: string;
  copies?: number;
  pageCount: number;
  createdAt: Date;
}

const printHistorySchema = new Schema<IPrintHistory>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, ref: "Form", required: true, index: true },
    formTitle: { type: String },
    workspaceId: { type: String, default: "default", index: true },
    userId: { type: String, ref: "User", required: true },
    userName: { type: String },
    submissionId: { type: String, ref: "Submission" },
    action: {
      type: String,
      enum: ["pdf_export", "print_preview", "direct_print"],
      default: "pdf_export",
    },
    mode: { type: String, enum: ["blank", "filled"], default: "blank" },
    paperSize: { type: String, default: "A4" },
    layoutType: { type: String, default: "Standard" },
    copies: { type: Number, default: 1 },
    pageCount: { type: Number, default: 1 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

printHistorySchema.index({ formId: 1, createdAt: -1 });

export const PrintHistory = mongoose.model<IPrintHistory>(
  "PrintHistory",
  printHistorySchema,
);
