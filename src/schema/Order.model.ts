import mongoose, { Schema } from "mongoose";
import { OrderStatus } from "../libs/enums/order.enum";
import { Order } from "../libs/types/order";

const orderSchema = new Schema<Order>(
  {
    orderTotal: {
      type: Number,
      required: true,
    },
    orderDelivery: {
      type: Number,
      required: true,
    },
    orderPcDiscount: {
      type: Number,
      default: 0,
    },
    orderFirstDiscount: {
      type: Number,
      default: 0,
    },
    orderStatus: {
      type: String,
      enum: OrderStatus,
      default: OrderStatus.PAUSE,
    },
    paymentKey: {
      type: String,
    },
    memberId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Member",
    },
  },
  { timestamps: true },
);

export default mongoose.model<Order>("Order", orderSchema);
