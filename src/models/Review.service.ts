import { shapeIntoMongooseObjectId } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import { Review, ReviewInput } from "../libs/types/review";
import ReviewModel from "../schema/Review.model";

// Adds the author to each review. Reviews are public, so the password,
// phone and address of the author are removed.
const authorLookup = [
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
];

class ReviewService {
  private readonly reviewModel = ReviewModel;

  public async createReview(
    member: Member,
    input: ReviewInput,
  ): Promise<Review> {
    if (!input.comment?.trim() || input.rating < 1 || input.rating > 5) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    try {
      const result = await this.reviewModel.create({
        memberId: shapeIntoMongooseObjectId(member._id),
        productId: shapeIntoMongooseObjectId(input.productId),
        rating: Number(input.rating),
        comment: input.comment.trim(),
      });
      return result as unknown as Review;
    } catch (err) {
      console.log("Error, model:createReview:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async getProductReviews(id: string): Promise<Review[]> {
    const productId = shapeIntoMongooseObjectId(id);

    const result = await this.reviewModel
      .aggregate([
        { $match: { productId: productId } },
        { $sort: { createdAt: -1 } },
        ...authorLookup,
      ])
      .exec();

    return result as unknown as Review[];
  }

  // The 3 newest reviews
  public async getLatestReviews(): Promise<Review[]> {
    const result = await this.reviewModel
      .aggregate([{ $sort: { createdAt: -1 } }, { $limit: 3 }, ...authorLookup])
      .exec();

    return result as unknown as Review[];
  }

  // A member can delete only their own review
  public async deleteReview(member: Member, id: string): Promise<Review> {
    const result = await this.reviewModel
      .findOneAndDelete({
        _id: shapeIntoMongooseObjectId(id),
        memberId: shapeIntoMongooseObjectId(member._id),
      })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Review;
  }
}

export default ReviewService;
