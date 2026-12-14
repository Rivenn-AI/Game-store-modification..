import type { Types } from "mongoose";
import type {
  ComponentType,
  ProductBrand,
  ProductCollection,
  ProductStatus,
} from "../enums/product.enum";

export interface Product {
  _id: Types.ObjectId;
  productStatus: ProductStatus;
  productCollection: ProductCollection;
  productName: string;
  productBrand: ProductBrand;
  productPrice: number;
  productDiscount?: number;
  productLeftCount: number;
  productDesc?: string;
  productImages: string[];
  componentType?: ComponentType | null;
  socket?: string | null;
  ramType?: string | null;
  wattage?: number | null;
  productViews: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductInquiry {
  order: string;
  page: number;
  limit: number;
  productCollection?: ProductCollection;
  productBrand?: ProductBrand;
  search?: string;
}

export interface ProductInput {
  productStatus?: ProductStatus;
  productCollection: ProductCollection;
  productName: string;
  productBrand: ProductBrand;
  productPrice: number;
  productDiscount?: number;
  productLeftCount: number;
  productDesc?: string;
  productImages?: string[];
  componentType?: ComponentType | null;
  socket?: string | null;
  ramType?: string | null;
  wattage?: number | null;
  productViews?: number;
}

export interface ProductUpdateInput {
  _id: Types.ObjectId;
  productStatus?: ProductStatus;
  productCollection?: ProductCollection;
  productName?: string;
  productBrand?: ProductBrand;
  productPrice?: number;
  productDiscount?: number;
  productLeftCount?: number;
  productDesc?: string;
  productImages?: string[];
  componentType?: ComponentType | null;
  socket?: string | null;
  ramType?: string | null;
  wattage?: number | null;
  productViews?: number;
}
