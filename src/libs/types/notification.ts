import { Types } from "mongoose";

export interface Notification {
  _id: Types.ObjectId;
  memberId: Types.ObjectId;
  orderId: Types.ObjectId;
  message: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}
