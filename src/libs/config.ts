import mongoose from "mongoose";
import { Response } from "express";

export const MORGAN_FORMAT = ":method :url :response-time [:status] \n";
export const AUTH_TIME = 24;

export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};

// Search text like "c++" or "(" must not work as a RegExp command
export const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Copies only the allowed fields, so a client cannot send extra ones (like memberType)
export const pickFields = (source: any, fields: string[]): any => {
  const result: any = {};
  fields.forEach((field) => {
    if (source?.[field] !== undefined) result[field] = source[field];
  });
  return result;
};

// Admin pages: show a browser alert, then open another page
export const alertAndRedirect = (res: Response, message: string, url: string) => {
  res.send(
    `<script> alert("${message}"); window.location.replace('${url}'); </script>`,
  );
};
