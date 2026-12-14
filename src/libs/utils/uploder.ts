import fs from "fs";
import multer from "multer";
import { v4 } from "uuid";
import Errors, { HttpCode, Message } from "../Errors";

const extensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const makeUploader = (address: string) => {
  const folder = `./uploads/${address}`;
  fs.mkdirSync(folder, { recursive: true });

  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, folder);
    },
    filename: function (req, file, cb) {
      cb(null, v4() + extensions[file.mimetype]);
    },
  });

  return multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (extensions[file.mimetype]) cb(null, true);
      else cb(new Errors(HttpCode.BAD_REQUEST, Message.WRONG_IMAGE));
    },
  });
};

export default makeUploader;
