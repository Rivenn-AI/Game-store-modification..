import mongoose from "mongoose";
import { Response } from "express";
import { Product } from "./types/product";

export const MORGAN_FORMAT = ":method :url :response-time [:status] \n";
export const AUTH_TIME = 24;

export const IS_PRODUCTION = process.env.NODE_ENV === "production";
export const TRUST_PROXY = Number(process.env.TRUST_PROXY ?? 0);
export const CLIENT_URLS = (process.env.CLIENT_URL ?? "http://localhost:3000")
  .split(",")
  .map((url) => url.trim());

const MAX_LIMIT = 50;
const MAX_PAGE = 10000;

export const getPaging = (query: any) => {
  const page = Math.floor(Number(query.page)) || 1;
  const limit = Math.floor(Number(query.limit)) || 10;
  return {
    page: Math.min(Math.max(page, 1), MAX_PAGE),
    limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
  };
};

export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

export const getSalePrice = (product: Product) =>
  roundMoney(product.productPrice * (1 - (product.productDiscount ?? 0) / 100));

export const PHONE_FORMAT = /^\+?([ -]?[0-9]){9,15}$/;
export const EMAIL_FORMAT = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;
export const MIN_PASSWORD_LENGTH = 8;
export const RESET_MINUTES = 30;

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
