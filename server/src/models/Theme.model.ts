import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface ITheme {
  _id: string;
  name: string;
  userId: string;
  workspaceId: string;
  config: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const ThemeSchema = new Schema<ITheme>(
  {
    _id: { type: String, default: () => uuidv4() },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    userId: { type: String, ref: "User", required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    config: { type: Schema.Types.Mixed, required: true },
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

ThemeSchema.index({ userId: 1, workspaceId: 1, updatedAt: -1 });

export const Theme = model<ITheme>("Theme", ThemeSchema);
