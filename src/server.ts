import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import app from "./app";
import { IS_PRODUCTION } from "./libs/config";
import { checkTossKeys } from "./libs/utils/toss";
import { startDailyBackup } from "./libs/utils/backup";

["MONGO_URL", "SECRET_TOKEN", "SESSION_SECRET"].forEach((name) => {
  if (!process.env[name]) throw new Error(`${name} is missing in .env`);
});
checkTossKeys();
if (IS_PRODUCTION && !process.env.CLIENT_URL) {
  throw new Error("CLIENT_URL is missing in .env");
}

const MONGO_URL = process.env.MONGO_URL as string;

mongoose
  .connect(MONGO_URL)
  .then(() => {
    console.log("MongoDB connection succeeded (GameStore)");
    if (IS_PRODUCTION) startDailyBackup();
    const PORT = process.env.PORT ?? 3005;
    app.listen(PORT, () => {
      console.log(`Server running on: http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
  });
