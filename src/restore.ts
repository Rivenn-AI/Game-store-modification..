import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import { createInterface } from "readline/promises";
import { makeBackup, readBackup, restoreBackup } from "./libs/utils/backup";

const run = async () => {
  const file = process.argv[2];
  if (!file) {
    throw new Error("Write the file name: npm run restore -- backups/<file>");
  }
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is missing in .env");

  const collections = await readBackup(file);
  await mongoose.connect(process.env.MONGO_URL);

  console.log(`Database "${mongoose.connection.name}" will be replaced with:`);
  collections.forEach(({ name, docs }) => console.log(`  ${name}: ${docs.length}`));

  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await terminal.question("Stop the server first. Type yes: ");
  terminal.close();
  if (answer.trim() !== "yes") {
    console.log("Nothing was changed.");
    return;
  }

  console.log("The current data is saved in:", await makeBackup());
  await restoreBackup(collections);
  console.log("The database is restored.");
};

run()
  .catch((err) => {
    console.error("The restore failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
