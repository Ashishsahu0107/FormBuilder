import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IPrintTemplate {
  _id: string;
  name: string;
  description?: string;
  category: string;
  formId?: string;
  workspaceId: string;
  createdBy: string;
  isPublic: boolean;
  printSettings: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const printTemplateSchema = new Schema<IPrintTemplate>(
  {
    _id: { type: String, default: () => uuidv4() },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: { type: String, default: "Custom" },
    formId: { type: String, ref: "Form", index: true },
    workspaceId: { type: String, default: "default", index: true },
    createdBy: { type: String, ref: "User", required: true },
    isPublic: { type: Boolean, default: false },
    printSettings: { type: Schema.Types.Mixed, required: true },
  },
  {
    timestamps: true,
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

printTemplateSchema.index({ workspaceId: 1, formId: 1, updatedAt: -1 });

export const PrintTemplate = mongoose.model<IPrintTemplate>(
  "PrintTemplate",
  printTemplateSchema,
);
