import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IWorkspace {
  _id: string;
  name: string;
  slug: string;
  ownerId: string;
  memberIds: string[];
  status: "active" | "suspended";
  storageUsedBytes: number;
  planId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    _id: { type: String, default: () => uuidv4() },
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    ownerId: { type: String, ref: "User", required: true, index: true },
    memberIds: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    storageUsedBytes: { type: Number, default: 0 },
    planId: { type: String, ref: "Plan" },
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

export const Workspace = model<IWorkspace>("Workspace", WorkspaceSchema);
