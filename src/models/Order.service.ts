import { shapeIntoMongooseObjectId } from "../libs/config";
import { OrderStatus } from "../libs/enums/order.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import {
  Order,
  OrderInquiry,
  OrderItemInput,
  OrderUpdateInput,
} from "../libs/types/order";
import OrderModel from "../schema/Order.model";
import OrderItemModel from "../schema/OrderItem.model";
import MemberService from "./Member.service";
import NotificationService from "./Notification.service";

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
  private readonly notificationService = new NotificationService();

  public async createOrder(
    member: Member,
    input: OrderItemInput[],
  ): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const amount = input.reduce(
      (sum, item) => sum + item.itemPrice * item.itemQuantity,
      0,
    );
    const delivery = amount < 100 ? 5 : 0;

    try {
      const newOrder = await this.orderModel.create({
        orderTotal: amount + delivery,
        orderDelivery: delivery,
        memberId: memberId,
      });

      // Save every product of the order as an OrderItem
      const orderItems = input.map((item) => ({
        ...item,
        orderId: newOrder._id,
        productId: shapeIntoMongooseObjectId(item.productId),
      }));
      await this.orderItemModel.create(orderItems);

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
    const memberId = shapeIntoMongooseObjectId(member._id);
    const orderId = shapeIntoMongooseObjectId(input.orderId);
    const orderStatus = input.orderStatus;

    // Only the admin can set SHIPPED
    if (orderStatus === OrderStatus.SHIPPED) {
      throw new Errors(HttpCode.FORBIDDEN, Message.UPDATE_FAILED);
    }

    const filter: Record<string, unknown> = { memberId: memberId, _id: orderId };
    // A shipped order can only be changed to FINISH (customer received it)
    if (orderStatus !== OrderStatus.FINISH) {
      filter.orderStatus = { $ne: OrderStatus.SHIPPED };
    }

    const result = await this.orderModel
      .findOneAndUpdate(filter, { orderStatus: orderStatus }, { new: true })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    // The customer gets 1 point when the order is paid
    if (orderStatus === OrderStatus.PROCESS) {
      await this.memberService.addUserPoint(member, 1);
    }

    return result as unknown as Order;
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

  // PROCESS -> SHIPPED, then the customer gets a notification
  public async shipOrder(id: string): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(id);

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
