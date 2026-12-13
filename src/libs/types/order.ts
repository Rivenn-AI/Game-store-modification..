import { Types } from "mongoose";
import { Product } from "./product";
import type { OrderStatus } from "../enums/order.enum";
import type { Member } from "./member";

export interface OrderItem {
  _id: Types.ObjectId;
  itemQuantity: number;
  itemPrice: number;
  orderId: Types.ObjectId;
  productId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  _id: Types.ObjectId;
  orderTotal: number;
  orderDelivery: number;
  orderPcDiscount: number;
  orderFirstDiscount: number;
  orderStatus: OrderStatus;
  memberId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  /** Aggregate orqali biriktiriladigan maydonlar **/
  orderItems?: OrderItem[];
  productData?: Product[];
  memberData?: Member;
}

export interface OrderItemInput {
  itemQuantity: number;
  productId: string;
}

// The whole price of a cart
export interface OrderPrice {
  itemsTotal: number;
  orderPcDiscount: number;
  orderFirstDiscount: number;
  orderDelivery: number;
  orderTotal: number;
}

export interface OrderInquiry {
  page: number;
  limit: number;
  orderStatus: OrderStatus;
}

export interface OrderUpdateInput {
  orderId: string;
  orderStatus: OrderStatus;
}
