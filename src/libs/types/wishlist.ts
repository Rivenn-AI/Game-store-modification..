import { Types } from "mongoose";
import { Product } from "./product";

export interface Wishlist {
  _id: Types.ObjectId;
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  /** Aggregate orqali biriktiriladigan maydon **/
  productData?: Product;
}

export interface WishlistInput {
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
}
