import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import { Wishlist } from "../libs/types/wishlist";
import WishlistModel from "../schema/Wishlist.model";

class WishlistService {
  private readonly wishlistModel = WishlistModel;

  // Like / unlike: removes the product if it is already saved, otherwise adds it
  public async toggleWishlist(
    member: Member,
    id: string,
  ): Promise<{ liked: boolean }> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const productId = shapeIntoMongooseObjectId(id);

    const exist = await this.wishlistModel
      .findOne({ memberId: memberId, productId: productId })
      .exec();

    if (exist) {
      await this.wishlistModel.deleteOne({ _id: exist._id }).exec();
      return { liked: false };
    }

    try {
      await this.wishlistModel.create({
        memberId: memberId,
        productId: productId,
      });
      return { liked: true };
    } catch (err) {
      console.log("Error, model:toggleWishlist:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async getMyWishlist(member: Member): Promise<Wishlist[]> {
    const memberId = shapeIntoMongooseObjectId(member._id);

    const result = await this.wishlistModel
      .aggregate([
        { $match: { memberId: memberId } },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            as: "productData",
          },
        },
        // Products deleted from the database are skipped
        { $unwind: "$productData" },
      ])
      .exec();

    return result as unknown as Wishlist[];
  }
}

export default WishlistService;
