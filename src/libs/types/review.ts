import { Types } from "mongoose";
import { Member } from "./member";

export interface Review {
  _id: Types.ObjectId;
  memberId: Types.ObjectId;
  productId: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  /** Aggregate orqali biriktiriladigan maydon **/
  memberData?: Member;
}

export interface ReviewInput {
  productId: string;
  rating: number;
  comment: string;
}
