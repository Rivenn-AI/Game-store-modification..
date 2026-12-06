import { Request, Response } from "express";
import { HttpCode, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import { ReviewInput } from "../libs/types/review";
import ReviewService from "../models/Review.service";

const reviewService = new ReviewService();
const reviewController: T = {};

reviewController.createReview = async (req: ExtendedRequest, res: Response) => {
  try {
    const input: ReviewInput = req.body;
    const result = await reviewService.createReview(req.member, input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error, createReview:", err);
    sendError(res, err);
  }
};

reviewController.getProductReviews = async (req: Request, res: Response) => {
  try {
    const { productId } = req.params;
    const result = await reviewService.getProductReviews(productId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProductReviews:", err);
    sendError(res, err);
  }
};

reviewController.getLatestReviews = async (req: Request, res: Response) => {
  try {
    const result = await reviewService.getLatestReviews();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getLatestReviews:", err);
    sendError(res, err);
  }
};

reviewController.deleteReview = async (req: ExtendedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await reviewService.deleteReview(req.member, id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, deleteReview:", err);
    sendError(res, err);
  }
};

export default reviewController;
