import { shapeIntoMongooseObjectId } from "../libs/config";
import { Member } from "../libs/types/member";
import { Notification } from "../libs/types/notification";
import { Order } from "../libs/types/order";
import NotificationModel from "../schema/Notification.model";

class NotificationService {
  private readonly notificationModel;

  constructor() {
    this.notificationModel = NotificationModel;
  }

  // Order jo'natilganda mijozga xabar yozish
  public async notifyShipped(order: Order): Promise<void> {
    await this.notificationModel.create({
      memberId: order.memberId,
      orderId: order._id,
      message: `Your order #${String(order._id).slice(-6)} has been shipped!`,
    });
  }

  // Mijozning xabarlari (eng yangisi birinchi)
  public async getMyNotifications(member: Member): Promise<Notification[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.notificationModel
      .find({ memberId: memberId })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
    return result as unknown as Notification[];
  }

  // Mijozning barcha xabarlarini o'qilgan deb belgilash
  public async readMyNotifications(member: Member): Promise<void> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    await this.notificationModel
      .updateMany({ memberId: memberId, isRead: false }, { isRead: true })
      .exec();
  }
}

export default NotificationService;
