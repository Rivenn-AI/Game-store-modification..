import { Types } from "mongoose";

export interface Review {
  _id: Types.ObjectId;
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewInput {
  productId: string;
  rating: number;
  comment: string;
}
