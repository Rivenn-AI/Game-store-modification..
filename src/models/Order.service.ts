import mongoose, { ClientSession, Types } from "mongoose";
import {
  getSalePrice,
  roundMoney,
  shapeIntoMongooseObjectId,
} from "../libs/config";
import { MAIN_PARTS } from "../libs/enums/product.enum";
import { OrderStatus } from "../libs/enums/order.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import {
  Order,
  OrderInquiry,
  OrderItemInput,
  OrderPrice,
  OrderUpdateInput,
  PaymentInfo,
  PaymentInput,
} from "../libs/types/order";
import { Product } from "../libs/types/product";
import { confirmTossPayment, isTossOn, toWon } from "../libs/utils/toss";
import OrderModel from "../schema/Order.model";
import OrderItemModel from "../schema/OrderItem.model";
import MemberService from "./Member.service";
import ProductService from "./Product.service";
import NotificationService from "./Notification.service";

const PC_DISCOUNT = 5;
const FIRST_ORDER_DISCOUNT = 10;
const FIRST_ORDER_MAX = 50;

interface OrderLine {
  product: Product;
  quantity: number;
  price: number;
}

const orderItemsLookup = [
  {
    $lookup: {
      from: "orderItems",
      localField: "_id",
      foreignField: "orderId",
      as: "orderItems",
    },
  },
  {
    $lookup: {
      from: "products",
      localField: "orderItems.productId",
      foreignField: "_id",
      as: "productData",
    },
  },
];

class OrderService {
  private readonly orderModel = OrderModel;
  private readonly orderItemModel = OrderItemModel;
  private readonly memberService = new MemberService();
  private readonly productService = new ProductService();
  private readonly notificationService = new NotificationService();

  private async getOrderLines(input: OrderItemInput[]): Promise<OrderLine[]> {
    if (!Array.isArray(input) || input.length === 0) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    const lines: OrderLine[] = [];
    for (const item of input) {
      const quantity = Number(item.itemQuantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
      }
      const product = await this.productService.getAvailableProduct(
        String(item.productId),
        quantity,
      );
      lines.push({ product, quantity, price: getSalePrice(product) });
    }
    return lines;
  }

  private getPcDiscount(lines: OrderLine[]): number {
    const prices = MAIN_PARTS.map((type) =>
      Math.max(
        0,
        ...lines
          .filter((line) => line.product.componentType === type)
          .map((line) => line.price),
      ),
    );
    if (prices.includes(0)) return 0;

    const pcPrice = prices.reduce((sum, price) => sum + price, 0);
    return roundMoney((pcPrice * PC_DISCOUNT) / 100);
  }

  private async isFirstOrder(member: Member): Promise<boolean> {
    const order = await this.orderModel
      .findOne({
        memberId: shapeIntoMongooseObjectId(member._id),
        orderStatus: { $ne: OrderStatus.DELETE },
      })
      .exec();
    return !order;
  }

  private async calculatePrice(
    member: Member | null,
    lines: OrderLine[],
  ): Promise<OrderPrice> {
    const itemsTotal = roundMoney(
      lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    );
    const pcDiscount = this.getPcDiscount(lines);

    let firstDiscount = 0;
    if (member && (await this.isFirstOrder(member))) {
      firstDiscount = Math.min(
        roundMoney(((itemsTotal - pcDiscount) * FIRST_ORDER_DISCOUNT) / 100),
        FIRST_ORDER_MAX,
      );
    }
    const delivery = itemsTotal < 100 ? 5 : 0;

    return {
      itemsTotal: itemsTotal,
      orderPcDiscount: pcDiscount,
      orderFirstDiscount: firstDiscount,
      orderDelivery: delivery,
      orderTotal: roundMoney(
        itemsTotal - pcDiscount - firstDiscount + delivery,
      ),
    };
  }

  public async getOrderPrice(
    member: Member | null,
    input: OrderItemInput[],
  ): Promise<OrderPrice> {
    const lines = await this.getOrderLines(input);
    return await this.calculatePrice(member, lines);
  }

  public async createOrder(
    member: Member,
    input: OrderItemInput[],
  ): Promise<Order> {
    const lines = await this.getOrderLines(input);
    const price = await this.calculatePrice(member, lines);

    try {
      const newOrder = await this.orderModel.create({
        orderTotal: price.orderTotal,
        orderDelivery: price.orderDelivery,
        orderPcDiscount: price.orderPcDiscount,
        orderFirstDiscount: price.orderFirstDiscount,
        memberId: shapeIntoMongooseObjectId(member._id),
      });

      await this.orderItemModel.create(
        lines.map((line) => ({
          productId: line.product._id,
          itemQuantity: line.quantity,
          itemPrice: line.price,
          orderId: newOrder._id,
        })),
      );

      return newOrder as unknown as Order;
    } catch (err) {
      console.log("Error, model:createOrder:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async getMyOrders(
    member: Member,
    inquiry: OrderInquiry,
  ): Promise<Order[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);

    const result = await this.orderModel
      .aggregate([
        { $match: { memberId: memberId, orderStatus: inquiry.orderStatus } },
        { $sort: { updatedAt: -1 } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        ...orderItemsLookup,
      ])
      .exec();

    return result as unknown as Order[];
  }

  public async updateOrder(
    member: Member,
    input: OrderUpdateInput,
  ): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(String(input.orderId));

    switch (input.orderStatus) {
      case OrderStatus.PROCESS:
        if (isTossOn()) throw new Errors(HttpCode.BAD_REQUEST, Message.USE_TOSS);
        return await this.payOrder(member, orderId);
      case OrderStatus.DELETE:
        return await this.changeStatus(member, orderId, OrderStatus.PAUSE, OrderStatus.DELETE);
      case OrderStatus.FINISH:
        return await this.changeStatus(member, orderId, OrderStatus.SHIPPED, OrderStatus.FINISH);
      default:
        throw new Errors(HttpCode.FORBIDDEN, Message.UPDATE_FAILED);
    }
  }

  private async changeStatus(
    member: Member,
    orderId: Types.ObjectId,
    from: OrderStatus,
    to: OrderStatus,
    session?: ClientSession,
  ): Promise<Order> {
    const result = await this.orderModel
      .findOneAndUpdate(
        {
          _id: orderId,
          memberId: shapeIntoMongooseObjectId(member._id),
          orderStatus: from,
        },
        { orderStatus: to },
        { returnDocument: "after", session: session },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    return result as unknown as Order;
  }

  public async startPayment(
    member: Member,
    orderId: string,
  ): Promise<PaymentInfo> {
    const order = await this.orderModel
      .findOne({
        _id: shapeIntoMongooseObjectId(String(orderId)),
        memberId: shapeIntoMongooseObjectId(member._id),
        orderStatus: OrderStatus.PAUSE,
      })
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const id = String(order._id);
    return {
      clientKey: isTossOn() ? String(process.env.TOSS_CLIENT_KEY) : null,
      orderName: `GameStore order #${id.slice(-6).toUpperCase()}`,
      orderTotal: order.orderTotal,
      amount: toWon(order.orderTotal),
    };
  }

  public async confirmPayment(
    member: Member,
    input: PaymentInput,
  ): Promise<Order> {
    if (!isTossOn()) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.PAYMENT_FAILED);
    }
    const payment: PaymentInput = {
      paymentKey: String(input.paymentKey),
      tossOrderId: String(input.tossOrderId),
      amount: Number(input.amount),
    };
    const orderId = shapeIntoMongooseObjectId(payment.tossOrderId.split("-")[0]);

    const paidOrder = await this.orderModel
      .findOne({
        _id: orderId,
        memberId: shapeIntoMongooseObjectId(member._id),
        paymentKey: payment.paymentKey,
      })
      .exec();
    if (paidOrder) return paidOrder as unknown as Order;

    return await this.payOrder(member, orderId, payment);
  }

  private async payOrder(
    member: Member,
    orderId: Types.ObjectId,
    payment?: PaymentInput,
  ): Promise<Order> {
    return await mongoose.connection.transaction(async (session) => {
      const order = await this.changeStatus(
        member,
        orderId,
        OrderStatus.PAUSE,
        OrderStatus.PROCESS,
        session,
      );

      const items = await this.orderItemModel
        .find({ orderId: orderId })
        .session(session)
        .exec();
      for (const item of items) {
        await this.productService.takeFromStock(
          item.productId,
          item.itemQuantity,
          session,
        );
      }

      await this.memberService.addUserPoint(member, 1, session);

      if (order.orderFirstDiscount > 0) {
        const usedBefore = await this.orderModel
          .findOne({
            _id: { $ne: orderId },
            memberId: shapeIntoMongooseObjectId(member._id),
            orderFirstDiscount: { $gt: 0 },
            orderStatus: { $nin: [OrderStatus.PAUSE, OrderStatus.DELETE] },
          })
          .session(session)
          .exec();
        if (usedBefore) {
          throw new Errors(HttpCode.BAD_REQUEST, Message.FIRST_ORDER_USED);
        }
      }

      if (payment) {
        if (payment.amount !== toWon(order.orderTotal)) {
          throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_AMOUNT);
        }
        await this.orderModel
          .updateOne({ _id: orderId }, { paymentKey: payment.paymentKey })
          .session(session)
          .exec();
        await confirmTossPayment(
          payment.paymentKey,
          payment.tossOrderId,
          payment.amount,
        );
      }
      return order;
    });
  }

  /** ADMIN **/

  public async getAllOrders(): Promise<Order[]> {
    const result = await this.orderModel
      .aggregate([
        { $sort: { createdAt: -1 } },
        ...orderItemsLookup,
        {
          $lookup: {
            from: "members",
            localField: "memberId",
            foreignField: "_id",
            as: "memberData",
          },
        },
        { $unwind: { path: "$memberData", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            "memberData.memberPassword": 0,
            "memberData.resetToken": 0,
            "memberData.resetExpires": 0,
            "memberData.passwordChangedAt": 0,
          },
        },
      ])
      .exec();

    return result as unknown as Order[];
  }

  public async getOrderStats(): Promise<
    { _id: OrderStatus; count: number; total: number }[]
  > {
    return await this.orderModel
      .aggregate([
        {
          $group: {
            _id: "$orderStatus",
            count: { $sum: 1 },
            total: { $sum: "$orderTotal" },
          },
        },
      ])
      .exec();
  }

  public async shipOrder(id: string): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(String(id));

    const result = await this.orderModel
      .findOneAndUpdate(
        { _id: orderId, orderStatus: OrderStatus.PROCESS },
        { orderStatus: OrderStatus.SHIPPED },
        { returnDocument: "after" },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    const order = result as unknown as Order;
    await this.notificationService.notifyShipped(order);
    return order;
  }
}

export default OrderService;
