import multer from "multer";
import { v4 } from "uuid";
import Errors, { HttpCode, Message } from "../Errors";

// Allowed image types and the extension each one is saved with
const extensions: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

// Saves uploaded images to uploads/<address> with a random file name
const makeUploader = (address: string) => {
  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, `./uploads/${address}`);
    },
    filename: function (req, file, cb) {
      cb(null, v4() + extensions[file.mimetype]);
    },
  });

  return multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
      if (extensions[file.mimetype]) cb(null, true);
      else cb(new Errors(HttpCode.BAD_REQUEST, Message.WRONG_IMAGE));
    },
  });
};

export default makeUploader;
