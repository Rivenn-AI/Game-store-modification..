import { Types } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Review, ReviewInput } from "../libs/types/review";
import ReviewModel from "../schema/Review.model";

class ReviewService {
  private readonly reviewModel;

  constructor() {
    this.reviewModel = ReviewModel;
  }

  // Yangi sharh va baho qo'shish
  public async createReview(
    memberId: Types.ObjectId,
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

    const mId = shapeIntoMongooseObjectId(memberId);
    const pId = shapeIntoMongooseObjectId(input.productId);

    try {
      const result = await this.reviewModel.create({
        memberId: mId,
        productId: pId,
        rating: Number(input.rating),
        comment: input.comment.trim(),
      });
      return result as unknown as Review;
    } catch (err) {
      console.error("Error, model:createReview:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  // Mahsulotga yozilgan barcha sharhlarni olish
  public async getProductReviews(productId: string): Promise<Review[]> {
    const pId = shapeIntoMongooseObjectId(productId);
    const result = await this.reviewModel
      .find({ productId: pId })
      .populate("memberId", "memberNick memberImage")
      .sort({ createdAt: -1 })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review[];
  }

  // O'z sharhini o'chirish
  public async deleteReview(
    memberId: Types.ObjectId,
    reviewId: string,
  ): Promise<Review> {
    const mId = shapeIntoMongooseObjectId(memberId);
    const rId = shapeIntoMongooseObjectId(reviewId);

    const result = await this.reviewModel
      .findOneAndDelete({ _id: rId, memberId: mId })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review;
  }
}

export default ReviewService;
