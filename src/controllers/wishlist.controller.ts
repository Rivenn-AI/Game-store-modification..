import { Response } from "express";
import { HttpCode, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import WishlistService from "../models/Wishlist.service";

const wishlistService = new WishlistService();
const wishlistController: T = {};

wishlistController.toggleWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const { productId } = req.body;
    const result = await wishlistService.toggleWishlist(req.member, productId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, toggleWishlist:", err);
    sendError(res, err);
  }
};

wishlistController.getMyWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const result = await wishlistService.getMyWishlist(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMyWishlist:", err);
    sendError(res, err);
  }
};

export default wishlistController;
