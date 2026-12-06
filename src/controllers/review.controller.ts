import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import { ReviewInput } from "../libs/types/review";
import ReviewService from "../models/Review.service";

const reviewService = new ReviewService();
const reviewController: T = {};

// 1. Sharh qoldirish (Login shart)
reviewController.createReview = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("createReview");
    const input: ReviewInput = req.body;
    const result = await reviewService.createReview(req.member, input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error, createReview:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// 2. Mahsulot sharhlarini ko'rish (Hamma uchun ochiq)
reviewController.getProductReviews = async (req: Request, res: Response) => {
  try {
    console.log("getProductReviews");
    const { productId } = req.params;
    const result = await reviewService.getProductReviews(productId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProductReviews:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// 3. Eng oxirgi sharhlar (Hamma uchun ochiq, bosh sahifa uchun)
reviewController.getLatestReviews = async (req: Request, res: Response) => {
  try {
    console.log("getLatestReviews");
    const result = await reviewService.getLatestReviews();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getLatestReviews:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// 4. O'z sharhini o'chirish (Login shart)
reviewController.deleteReview = async (req: ExtendedRequest, res: Response) => {
  try {
    console.log("deleteReview");
    const { id } = req.params;
    const result = await reviewService.deleteReview(req.member, id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, deleteReview:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default reviewController;
