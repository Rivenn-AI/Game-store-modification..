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

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

export const getSalePrice = (product: Product) =>
  roundMoney(product.productPrice * (1 - (product.productDiscount ?? 0) / 100));

export const PHONE_FORMAT = /^\+?([ -]?[0-9]){9,15}$/;
export const MIN_PASSWORD_LENGTH = 8;

export const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const pickFields = (source: any, fields: string[]): any => {
  const result: any = {};
  fields.forEach((field) => {
    if (source?.[field] !== undefined) result[field] = source[field];
  });
  return result;
};

export const alertAndRedirect = (res: Response, message: string, url: string) => {
  res.send(
    `<script> alert("${message}"); window.location.replace('${url}'); </script>`,
  );
};
