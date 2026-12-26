import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface ISupportTicket {
  _id: string;
  userId: string;
  workspaceId: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high" | "urgent";
  responses: Array<{
    id: string;
    authorId: string;
    authorName: string;
    authorRole: string;
    message: string;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicket>(
  {
    _id: { type: String, default: () => uuidv4() },
    userId: { type: String, ref: "User", required: true, index: true },
    workspaceId: { type: String, default: "default" },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "closed"],
      default: "open",
      index: true,
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    responses: {
      type: [
        {
          id: String,
          authorId: String,
          authorName: String,
          authorRole: String,
          message: String,
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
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

export const SupportTicket = model<ISupportTicket>(
  "SupportTicket",
  SupportTicketSchema,
);
