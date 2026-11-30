import { Types } from "mongoose";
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

class OrderService {
  private readonly orderModel;
  private readonly orderItemModel;
  private readonly memberService;
  private readonly notificationService;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.memberService = new MemberService();
    this.notificationService = new NotificationService();
  }

  // 1. Yangi buyurtma yaratish
  public async createOrder(
    member: Member,
    input: OrderItemInput[],
  ): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const amount = input.reduce((accumulator: number, item: OrderItemInput) => {
      return accumulator + item.itemPrice * item.itemQuantity;
    }, 0);
    const delivery = amount < 100 ? 5 : 0;

    try {
      const newOrder = await this.orderModel.create({
        orderTotal: amount + delivery,
        orderDelivery: delivery,
        memberId: memberId,
      });

      const orderId = newOrder._id;
      console.log("Created orderId:", orderId);
      await this.recordOrderItem(orderId, input);

      return newOrder as unknown as Order;
    } catch (err) {
      console.log("Error, model:createOrder:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  // Buyurtma ichidagi har bir mahsulotni OrderItem ga yozish
  private async recordOrderItem(
    orderId: Types.ObjectId,
    input: OrderItemInput[],
  ): Promise<void> {
    const promisedList = input.map(async (item: OrderItemInput) => {
      item.orderId = orderId;
      item.productId = shapeIntoMongooseObjectId(item.productId);
      await this.orderItemModel.create(item);
      return "INSERTED";
    });

    const orderItemsState = await Promise.all(promisedList);
    console.log("orderItemsState:", orderItemsState);
  }

  // 2. Mijozning barcha buyurtmalarini olish (Pagination va Status filtri bilan)
  public async getMyOrders(
    member: Member,
    inquiry: OrderInquiry,
  ): Promise<Order[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const matches = { memberId: memberId, orderStatus: inquiry.orderStatus };

    const result = await this.orderModel
      .aggregate([
        { $match: matches },
        { $sort: { updatedAt: -1 } },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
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
      ])
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Order[];
  }

  // 3. Buyurtma statusini yangilash (masalan, PAUSE -> PROCESS -> FINISH)
  public async updateOrder(
    member: Member,
    input: OrderUpdateInput,
  ): Promise<Order> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const orderId = shapeIntoMongooseObjectId(input.orderId);
    const orderStatus = input.orderStatus;

    // SHIPPED statusini faqat admin qo'ya oladi
    if (orderStatus === OrderStatus.SHIPPED) {
      throw new Errors(HttpCode.FORBIDDEN, Message.UPDATE_FAILED);
    }

    const result = await this.orderModel
      .findOneAndUpdate(
        {
          memberId: memberId,
          _id: orderId,
          // Jo'natilgan orderni mijoz faqat FINISH (qabul qildim) qila oladi
          ...(orderStatus !== OrderStatus.FINISH && {
            orderStatus: { $ne: OrderStatus.SHIPPED },
          }),
        },
        { orderStatus: orderStatus },
        { new: true },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    // Buyurtma to'lanib jarayonga o'tganda mijozga bonus ball beriladi:
    if (orderStatus === OrderStatus.PROCESS) {
      await this.memberService.addUserPoint(member, 1);
    }

    return result as unknown as Order;
  }
  /** ==============================
   *  BSSR: ADMIN ORDERS
   *  ============================== */

  // 4. Admin: barcha buyurtmalar (mijoz va mahsulotlari bilan)
  public async getAllOrders(): Promise<Order[]> {
    const result = await this.orderModel
      .aggregate([
        { $sort: { createdAt: -1 } },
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
        {
          $lookup: {
            from: "members",
            localField: "memberId",
            foreignField: "_id",
            as: "memberData",
          },
        },
        { $unwind: { path: "$memberData", preserveNullAndEmptyArrays: true } },
        // $lookup "select: false" ni hisobga olmaydi, parolni o'zimiz olib tashlaymiz
        { $project: { "memberData.memberPassword": 0 } },
      ])
      .exec();

    return result as unknown as Order[];
  }

  // 5. Admin: orderni jo'natish (PROCESS -> SHIPPED) va mijozga xabar berish
  public async shipOrder(id: string): Promise<Order> {
    const orderId = shapeIntoMongooseObjectId(id);

    // Faqat to'langan (PROCESS) order jo'natiladi, ikki marta bosilsa xabar takrorlanmaydi
    const result = await this.orderModel
      .findOneAndUpdate(
        { _id: orderId, orderStatus: OrderStatus.PROCESS },
        { orderStatus: OrderStatus.SHIPPED },
        { new: true },
      )
      .exec();

    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    const order = result as unknown as Order;
    try {
      await this.notificationService.notifyShipped(order);
    } catch (err) {
      console.log("Error, model:shipOrder:", err);
      // Xabar yozilmasa, status ortga qaytadi va admin qayta urinishi mumkin
      await this.orderModel
        .updateOne(
          { _id: orderId, orderStatus: OrderStatus.SHIPPED },
          { orderStatus: OrderStatus.PROCESS },
        )
        .exec();
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.UPDATE_FAILED);
    }

    return order;
  }
}

export default OrderService;
