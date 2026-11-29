import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Wishlist } from "../libs/types/wishlist";
import WishlistModel from "../schema/Wishlist.model";
import { Types } from "mongoose";

class WishlistService {
  private readonly wishlistModel;

  constructor() {
    this.wishlistModel = WishlistModel;
  }

  // Sevimlilarga qo'shish / olib tashlash (Toggle)
  public async toggleWishlist(
    memberId: Types.ObjectId,
    productId: string,
  ): Promise<{ liked: boolean }> {
    const mId = shapeIntoMongooseObjectId(memberId);
    const pId = shapeIntoMongooseObjectId(productId);

    const existing = await this.wishlistModel
      .findOne({ memberId: mId, productId: pId })
      .exec();

    if (existing) {
      await this.wishlistModel.deleteOne({ _id: existing._id }).exec();
      return { liked: false };
    }

    try {
      await this.wishlistModel.create({ memberId: mId, productId: pId });
      return { liked: true };
    } catch (err) {
      console.error("Error, model:toggleWishlist:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  // Mijozning barcha sevimli mahsulotlarini olish
  public async getMyWishlist(memberId: Types.ObjectId): Promise<Wishlist[]> {
    const mId = shapeIntoMongooseObjectId(memberId);
    const result = await this.wishlistModel
      .find({ memberId: mId })
      .populate("productId")
      .sort({ createdAt: -1 })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Wishlist[];
  }
}

export default WishlistService;
