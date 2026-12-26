import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface INotification {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  link?: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    _id: { type: String, default: () => uuidv4() },
    userId: { type: String, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ["info", "success", "warning", "error"],
      default: "info",
    },
    read: { type: Boolean, default: false },
    link: { type: String },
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

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export const Notification = model<INotification>(
  "Notification",
  NotificationSchema,
);
