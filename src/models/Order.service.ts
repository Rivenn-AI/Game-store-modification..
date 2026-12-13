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
} from "../libs/types/order";
import { Product } from "../libs/types/product";
import OrderModel from "../schema/Order.model";
import OrderItemModel from "../schema/OrderItem.model";
import MemberService from "./Member.service";
import ProductService from "./Product.service";
import NotificationService from "./Notification.service";

const PC_DISCOUNT = 5; // %
const FIRST_ORDER_DISCOUNT = 10; // %
const FIRST_ORDER_MAX = 50; // $

// One product of the cart with its real price
interface OrderLine {
  product: Product;
  quantity: number;
  price: number;
}

// Adds each order's items and their products to the result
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

  // The client sends only productId and itemQuantity.
  // The products and prices always come from the database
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

  // 5% off one full PC: every main part must be in the order.
  // If there are two of the same type, the more expensive one counts
  private getPcDiscount(lines: OrderLine[]): number {
    const prices = MAIN_PARTS.map((type) =>
      Math.max(
        0,
        ...lines
          .filter((line) => line.product.componentType === type)
          .map((line) => line.price),
      ),
    );
    if (prices.includes(0)) return 0; // some part is missing

    const pcPrice = prices.reduce((sum, price) => sum + price, 0);
    return roundMoney((pcPrice * PC_DISCOUNT) / 100);
  }

  // A cancelled order does not count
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

  // The price shown in the cart. A guest (null) can see it too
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

      // Save every product of the order as an OrderItem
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

  // The customer can only: pay or cancel a PAUSE order, and finish a SHIPPED one
  public async updateOrder(
    member: Member,
    input: OrderUpdateInput,
  ): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(String(input.orderId));

    switch (input.orderStatus) {
      case OrderStatus.PROCESS:
        return await this.payOrder(member, orderId);
      case OrderStatus.DELETE:
        return await this.changeStatus(member, orderId, OrderStatus.PAUSE, OrderStatus.DELETE);
      case OrderStatus.FINISH:
        return await this.changeStatus(member, orderId, OrderStatus.SHIPPED, OrderStatus.FINISH);
      default:
        throw new Errors(HttpCode.FORBIDDEN, Message.UPDATE_FAILED);
    }
  }

  // Changes the status only if the order is in the "from" status now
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
        { new: true, session: session },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    return result as unknown as Order;
  }

  // Payment changes the status, the stock and the points together.
  // In a transaction, if one step fails MongoDB cancels all of them
  private async payOrder(
    member: Member,
    orderId: Types.ObjectId,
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

      // The customer gets 1 point for every paid order
      await this.memberService.addUserPoint(member, 1, session);

      // Two orders created at the same moment could both get the discount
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
      return order;
    });
  }

  /** ADMIN **/

  // All orders with their products and customer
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
        // $lookup ignores "select: false", so the password is removed here
        { $project: { "memberData.memberPassword": 0 } },
      ])
      .exec();

    return result as unknown as Order[];
  }

  // Number of orders and their total sum for each status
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

  // PROCESS -> SHIPPED, then the customer gets a notification
  public async shipOrder(id: string): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(String(id));

    // Only paid (PROCESS) orders can be shipped, so a double click
    // does not create a second notification
    const result = await this.orderModel
      .findOneAndUpdate(
        { _id: orderId, orderStatus: OrderStatus.PROCESS },
        { orderStatus: OrderStatus.SHIPPED },
        { new: true },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    const order = result as unknown as Order;
    await this.notificationService.notifyShipped(order);
    return order;
  }
}

export default OrderService;
