import mongoose, { Schema } from "mongoose";
import { Notification } from "../libs/types/notification";

const notificationSchema = new Schema<Notification>(
  {
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

// Mijozning xabarlarini tezroq olish uchun indeks:
notificationSchema.index({ memberId: 1, createdAt: -1 });

export default mongoose.model<Notification>("Notification", notificationSchema);
