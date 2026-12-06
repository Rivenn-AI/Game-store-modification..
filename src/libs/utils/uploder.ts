import path from "path";
import multer from "multer";
import { v4 } from "uuid";

// Saves uploaded images to uploads/<address> with a random file name
const makeUploader = (address: string) => {
  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, `./uploads/${address}`);
    },
    filename: function (req, file, cb) {
      const extension = path.parse(file.originalname).ext;
      cb(null, v4() + extension);
    },
  });
  return multer({ storage: storage });
};

export default makeUploader;
