import mongoose, { Schema } from "mongoose";
import { OrderItem } from "../libs/types/order";

const orderItemSchema = new Schema<OrderItem>(
  {
    itemQuantity: {
      type: Number,
      required: true,
    },
    itemPrice: {
      type: Number,
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
    },
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
    },
  },
  { timestamps: true, collection: "orderItems" },
);

orderItemSchema.index({ orderId: 1 });

export default mongoose.model<OrderItem>("OrderItem", orderItemSchema);
