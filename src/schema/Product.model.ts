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
      required: true,
    },

    productPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    // Discount in %, for example 20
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

    // The next 4 fields are only for the "Build your own PC" page
    componentType: {
      type: String,
      enum: ComponentType,
    },

    // CPU and MOTHERBOARD must have the same socket, for example "AM5"
    socket: {
      type: String,
    },

    // RAM and MOTHERBOARD must have the same type, for example "DDR5"
    ramType: {
      type: String,
    },

    // Power the part uses, or the power a PSU gives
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

// Qidiruv va saralashni tezlashtirish uchun indekslar:
productSchema.index(
  { productName: 1, productPrice: 1, productBrand: 1 },
  { unique: true },
);

export default mongoose.model<Product>("Product", productSchema);
