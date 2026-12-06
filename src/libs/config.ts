import mongoose from "mongoose";
import { Response } from "express";

export const MORGAN_FORMAT = ":method :url :response-time [:status] \n";
export const AUTH_TIME = 24;

export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};

// Admin pages: show a browser alert, then open another page
export const alertAndRedirect = (res: Response, message: string, url: string) => {
  res.send(
    `<script> alert("${message}"); window.location.replace('${url}'); </script>`,
  );
};
