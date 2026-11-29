import { Response } from "express";
import Errors, { HttpCode } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import WishlistService from "../models/Wishlist.service";

const wishlistService = new WishlistService();
const wishlistController: T = {};

// 1. Mahsulotni sevimlilarga qo'shish yoki olib tashlash
wishlistController.toggleWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("toggleWishlist");
    const { productId } = req.body;
    const result = await wishlistService.toggleWishlist(
      req.member._id,
      productId,
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, toggleWishlist:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// 2. Mening sevimli mahsulotlarim ro'yxati
wishlistController.getMyWishlist = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMyWishlist");
    const result = await wishlistService.getMyWishlist(req.member._id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMyWishlist:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default wishlistController;
