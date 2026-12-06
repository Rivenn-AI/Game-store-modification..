import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import { Review, ReviewInput } from "../libs/types/review";
import ReviewModel from "../schema/Review.model";

class ReviewService {
  private readonly reviewModel;

  constructor() {
    this.reviewModel = ReviewModel;
  }

  // 1. Yangi sharh va baho qo'shish
  public async createReview(
    member: Member,
    input: ReviewInput,
  ): Promise<Review> {
    if (
      !input.comment ||
      input.comment.trim().length === 0 ||
      input.rating < 1 ||
      input.rating > 5
    ) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    const memberId = shapeIntoMongooseObjectId(member._id);
    const productId = shapeIntoMongooseObjectId(input.productId);

    try {
      const result = await this.reviewModel.create({
        memberId: memberId,
        productId: productId,
        rating: Number(input.rating),
        comment: input.comment.trim(),
      });
      return result as unknown as Review;
    } catch (err) {
      console.log("Error, model:createReview:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  // 2. Mahsulotga yozilgan barcha sharhlar (yozgan a'zo ma'lumoti bilan)
  public async getProductReviews(id: string): Promise<Review[]> {
    const productId = shapeIntoMongooseObjectId(id);

    const result = await this.reviewModel
      .aggregate([
        { $match: { productId: productId } },
        { $sort: { createdAt: -1 } },
        {
          $lookup: {
            from: "members",
            localField: "memberId",
            foreignField: "_id",
            as: "memberData",
          },
        },
        { $unwind: { path: "$memberData", preserveNullAndEmptyArrays: true } },
        // Sharhlar hamma uchun ochiq — parol, telefon va manzilni chiqarmaymiz
        {
          $project: {
            "memberData.memberPassword": 0,
            "memberData.memberPhone": 0,
            "memberData.memberAddress": 0,
          },
        },
      ])
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review[];
  }

  // 3. Eng oxirgi 3 ta sharh (bosh sahifa uchun)
  public async getLatestReviews(): Promise<Review[]> {
    const result = await this.reviewModel
      .aggregate([
        { $sort: { createdAt: -1 } },
        { $limit: 3 },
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
            "memberData.memberPhone": 0,
            "memberData.memberAddress": 0,
          },
        },
      ])
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review[];
  }

  // 4. O'z sharhini o'chirish
  public async deleteReview(member: Member, id: string): Promise<Review> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const reviewId = shapeIntoMongooseObjectId(id);

    const result = await this.reviewModel
      .findOneAndDelete({ _id: reviewId, memberId: memberId })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review;
  }
}

export default ReviewService;
