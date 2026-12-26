import "dotenv/config";
import { connectMongoDB, disconnectMongoDB } from "@/config/mongodb";
import { config } from "@/config";
import { createApp } from "./app";
import { startSchedulerWorker, stopSchedulerWorker } from "@/workers/scheduler.worker";

const app = createApp();

const start = async () => {
  try {
    await connectMongoDB();
    startSchedulerWorker(15000);
    app.listen(config.port, () => {
      console.log(`Server running on http://localhost:${config.port}`);
      console.log(`Environment: ${config.nodeEnv}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

process.on("SIGINT", async () => {
  stopSchedulerWorker();
  await disconnectMongoDB();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  stopSchedulerWorker();
  await disconnectMongoDB();
  process.exit(0);
});

start();
