import { Types } from "mongoose";

export interface Wishlist {
  _id: Types.ObjectId;
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface WishlistInput {
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
}
