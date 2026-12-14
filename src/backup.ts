import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { makeBackup, removeOldBackups } from "./libs/utils/backup";

const run = async () => {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is missing in .env");
  await mongoose.connect(process.env.MONGO_URL);

  const file = await makeBackup();
  removeOldBackups();
  console.log("The backup is ready:", file);
};

run()
  .catch((err) => {
    console.error("The backup failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
