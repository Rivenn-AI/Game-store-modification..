import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import app from "./app";
import { checkTossKeys } from "./libs/utils/toss";

["MONGO_URL", "SECRET_TOKEN", "SESSION_SECRET"].forEach((name) => {
  if (!process.env[name]) throw new Error(`${name} is missing in .env`);
});
checkTossKeys();

const MONGO_URL = process.env.MONGO_URL as string;

mongoose
  .connect(MONGO_URL)
  .then(() => {
    console.log("MongoDB connection succeeded (GameStore)");
    const PORT = process.env.PORT ?? 3005;
    app.listen(PORT, () => {
      console.log(`Server running on: http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
  });
