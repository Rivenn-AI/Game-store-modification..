import mongoose, { Schema } from "mongoose";
import {
  ComponentType,
  ProductBrand,
  ProductCollection,
  ProductStatus,
} from "../libs/enums/product.enum";
import { Product } from "../libs/types/product";

const productSchema = new Schema<Product>(
  {
    productStatus: {
      type: String,
      enum: ProductStatus,
      default: ProductStatus.PAUSE,
    },

    productCollection: {
      type: String,
      enum: ProductCollection,
      required: true,
    },

    productBrand: {
      type: String,
      enum: ProductBrand,
      default: ProductBrand.OTHER,
    },

    productName: {
      type: String,
      trim: true,
      required: true,
    },

    productPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    productDiscount: {
      type: Number,
      default: 0,
      min: 0,
      max: 90,
    },

    productLeftCount: {
      type: Number,
      required: true,
      min: 0,
    },

    productDesc: {
      type: String,
    },

    productImages: {
      type: [String],
      default: [],
    },

    componentType: {
      type: String,
      enum: ComponentType,
    },

    socket: {
      type: String,
    },

    ramType: {
      type: String,
    },

    wattage: {
      type: Number,
      min: 0,
    },

    productViews: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

productSchema.index(
  { productName: 1, productPrice: 1, productBrand: 1 },
  { unique: true },
);

export default mongoose.model<Product>("Product", productSchema);
