import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { createGunzip, createGzip } from "zlib";
import { createInterface } from "readline";
import mongoose from "mongoose";

const { EJSON } = mongoose.mongo.BSON;

const FOLDER = "./backups";
const FILE_FORMAT = /^gamestore-.*\.json\.gz$/;
const MAX_BACKUPS = 14;
const SKIPPED = ["sessions"];
const ONE_HOUR = 60 * 60 * 1000;
const ONE_DAY = 24 * ONE_HOUR;

export interface BackupCollection {
  name: string;
  indexes: any[];
  docs: any[];
}

const getDb = () => {
  const db = mongoose.connection.db;
  if (!db) throw new Error("The database is not connected");
  return db;
};

const getBackupFiles = (): string[] => {
  if (!fs.existsSync(FOLDER)) return [];
  return fs
    .readdirSync(FOLDER)
    .filter((file) => FILE_FORMAT.test(file))
    .sort();
};

async function* readDatabase() {
  const db = getDb();
  const session = mongoose.connection
    .getClient()
    .startSession({ snapshot: true });
  const toLine = (value: object) =>
    EJSON.stringify(value, { relaxed: false }) + "\n";
  let total = 0;

  try {
    const collections = await db
      .listCollections({ type: "collection" })
      .toArray();

    for (const { name } of collections) {
      if (SKIPPED.includes(name) || name.startsWith("system.")) continue;

      const indexes = await db.collection(name).indexes();
      yield toLine({ collection: name, indexes: indexes });

      const docs = db.collection(name).find({}, { session: session });
      for await (const doc of docs) {
        total++;
        yield toLine({ doc: doc });
      }
    }
    yield toLine({ end: true, total: total });
  } finally {
    await session.endSession();
  }
}

export const makeBackup = async (): Promise<string> => {
  fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
  const time = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(FOLDER, `gamestore-${time}.json.gz`);
  const unfinished = `${file}.part`;

  try {
    await pipeline(
      Readable.from(readDatabase()),
      createGzip(),
      fs.createWriteStream(unfinished, { mode: 0o600 }),
    );
    fs.renameSync(unfinished, file);
  } catch (err) {
    fs.rmSync(unfinished, { force: true });
    throw err;
  }
  return file;
};

export const removeOldBackups = () => {
  getBackupFiles()
    .slice(0, -MAX_BACKUPS)
    .forEach((file) => fs.rmSync(path.join(FOLDER, file)));
};

export const readBackup = async (file: string): Promise<BackupCollection[]> => {
  const result: BackupCollection[] = [];
  let total = 0;
  let isFinished = false;

  const input = fs.createReadStream(file).pipe(createGunzip());
  const lines = createInterface({ input: input });
  for await (const text of lines) {
    const line = EJSON.parse(text, { relaxed: false }) as any;
    if (line.collection) {
      result.push({ name: line.collection, indexes: line.indexes, docs: [] });
    } else if (line.doc) {
      result[result.length - 1].docs.push(line.doc);
      total++;
    } else if (line.end) {
      isFinished = Number(line.total) === total;
    }
  }

  if (!isFinished) throw new Error("The backup file is not complete");
  return result;
};

export const restoreBackup = async (collections: BackupCollection[]) => {
  const db = getDb();

  for (const { name, indexes, docs } of collections) {
    const newName = `restore_${name}`;
    await db.dropCollection(newName).catch(() => {});
    const newCollection = await db.createCollection(newName);

    if (docs.length) await newCollection.insertMany(docs);
    for (const { key, v, ns, ...options } of indexes) {
      if (options.name !== "_id_") await newCollection.createIndex(key, options);
    }
  }

  for (const { name } of collections) {
    await db.collection(`restore_${name}`).rename(name, { dropTarget: true });
  }
};

export const startDailyBackup = () => {
  const check = async () => {
    try {
      const last = getBackupFiles().pop();
      const lastTime = last
        ? fs.statSync(path.join(FOLDER, last)).mtimeMs
        : 0;
      if (Date.now() - lastTime < ONE_DAY) return;

      const file = await makeBackup();
      removeOldBackups();
      console.log("Daily backup is ready:", file);
    } catch (err) {
      console.log("Error, daily backup:", err);
    }
  };

  check();
  setInterval(check, ONE_HOUR).unref();
};
