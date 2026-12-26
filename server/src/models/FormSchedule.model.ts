import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IScheduleExecutionLog {
  action: "open" | "close" | "expire";
  executedAt: Date;
  status: "success" | "failed";
  message: string;
}

export interface IFormSchedule {
  _id: string;
  formId: string;
  workspaceId: string;
  createdBy: string;
  openAt?: Date;
  closeAt?: Date;
  timezone: string;
  status: "upcoming" | "active" | "completed" | "cancelled";
  openExecutedAt?: Date;
  closeExecutedAt?: Date;
  executionLogs: IScheduleExecutionLog[];
  createdAt: Date;
  updatedAt: Date;
}

const formScheduleSchema = new Schema<IFormSchedule>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, ref: "Form", required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    createdBy: { type: String, ref: "User", required: true },
    openAt: { type: Date, index: true },
    closeAt: { type: Date, index: true },
    timezone: { type: String, default: "UTC" },
    status: {
      type: String,
      enum: ["upcoming", "active", "completed", "cancelled"],
      default: "upcoming",
      index: true,
    },
    openExecutedAt: { type: Date },
    closeExecutedAt: { type: Date },
    executionLogs: {
      type: [
        {
          action: { type: String, enum: ["open", "close", "expire"] },
          executedAt: { type: Date, default: Date.now },
          status: { type: String, enum: ["success", "failed"] },
          message: { type: String },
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

formScheduleSchema.index({ status: 1, openAt: 1, closeAt: 1 });

export const FormSchedule = mongoose.model<IFormSchedule>(
  "FormSchedule",
  formScheduleSchema,
);
