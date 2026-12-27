import "dotenv/config";
import { connectMongoDB, disconnectMongoDB } from "@/config/mongodb";
import { seedAdmin } from "@/utils/seed";

async function run() {
  await connectMongoDB();
  await seedAdmin();
  await disconnectMongoDB();
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
