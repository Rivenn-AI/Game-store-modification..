import express from "express";
const router = express.Router();
import memberController from "./controllers/member.controller";
import productController from "./controllers/product.controller";
import wishlistController from "./controllers/wishlist.controller";
import reviewController from "./controllers/review.controller";
import orderController from "./controllers/order.controller";
import notificationController from "./controllers/notification.controller";
import makeUploader from "./libs/utils/uploder";
import {
  passwordLimiter,
  signupLimiter,
  updateLimiter,
} from "./libs/utils/rateLimiter";

/** ==============================
 *  MEMBER / CLIENT AUTH ROUTES
 *  ============================== */

router.get("/member/store", memberController.getStore);

router.post(
  "/member/signup",
  signupLimiter,
  makeUploader("members").single("memberImage"),
  memberController.signup,
);

router.post("/member/login", memberController.login);

router.post(
  "/member/password/forgot",
  passwordLimiter,
  memberController.forgotPassword,
);

router.post(
  "/member/password/reset",
  passwordLimiter,
  memberController.resetPassword,
);

router.post(
  "/member/logout",
  memberController.verifyAuth,
  memberController.logout,
);

router.get(
  "/member/detail",
  memberController.verifyAuth,
  memberController.getMemberDetail,
);

router.post(
  "/member/update",
  memberController.verifyAuth,
  updateLimiter,
  makeUploader("members").single("memberImage"),
  memberController.updateMember,
);

router.get("/member/top-users", memberController.getTopUsers);

/** ==============================
 *  PRODUCT CLIENT ROUTES
 *  ============================== */

router.get("/product/all", productController.getProducts);

router.get("/product/parts", productController.getParts);

router.get(
  "/product/:id",
  memberController.retrieveAuth,
  productController.getProduct,
);
/** ==============================
 *  WISHLIST ROUTES
 *  ============================== */

router.post(
  "/wishlist/toggle",
  memberController.verifyAuth,
  wishlistController.toggleWishlist,
);

router.get(
  "/wishlist/all",
  memberController.verifyAuth,
  wishlistController.getMyWishlist,
);
/** ==============================
 *  REVIEW / COMMENT ROUTES
 *  ============================== */

router.post(
  "/review/create",
  memberController.verifyAuth,
  reviewController.createReview,
);

router.get("/review/latest", reviewController.getLatestReviews);

router.get("/review/:productId", reviewController.getProductReviews);

router.delete(
  "/review/:id",
  memberController.verifyAuth,
  reviewController.deleteReview,
);
/** ==============================
 *  ORDER ROUTES
 *  ============================== */

router.post(
  "/order/price",
  memberController.retrieveAuth,
  orderController.getOrderPrice,
);

router.post(
  "/order/create",
  memberController.verifyAuth,
  orderController.createOrder,
);

router.get(
  "/order/all",
  memberController.verifyAuth,
  orderController.getMyOrders,
);

router.post(
  "/order/update",
  memberController.verifyAuth,
  orderController.updateOrder,
);

router.post(
  "/order/payment/start",
  memberController.verifyAuth,
  orderController.startPayment,
);

router.post(
  "/order/payment/confirm",
  memberController.verifyAuth,
  orderController.confirmPayment,
);
/** ==============================
 *  NOTIFICATION ROUTES
 *  ============================== */

router.get(
  "/notification/all",
  memberController.verifyAuth,
  notificationController.getMyNotifications,
);

router.post(
  "/notification/read",
  memberController.verifyAuth,
  notificationController.readMyNotifications,
);
export default router;
