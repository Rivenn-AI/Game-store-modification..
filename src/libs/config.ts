import mongoose from "mongoose";
import { Response } from "express";
import { Product } from "./types/product";

export const MORGAN_FORMAT = ":method :url :response-time [:status] \n";
export const AUTH_TIME = 24;

export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};

// Money with 2 digits: 59.970000001 -> 59.97
export const roundMoney = (value: number) => Math.round(value * 100) / 100;

// The price after the product's own discount (%)
export const getSalePrice = (product: Product) =>
  roundMoney(product.productPrice * (1 - (product.productDiscount ?? 0) / 100));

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
