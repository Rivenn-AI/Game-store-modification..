import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import { OrderStatus } from "../libs/enums/order.enum";
import Errors, { HttpCode, Message, sendError } from "../libs/Errors";
import { pickFields } from "../libs/config";
import MemberService from "../models/Member.service";
import OrderService from "../models/Order.service";
import ProductService from "../models/Product.service";

// JSON API for the admin section of the React app.
// The EJS admin pages use admin.controller.ts
const memberService = new MemberService();
const orderService = new OrderService();
const productService = new ProductService();
const adminApiController: T = {};

const MAX_IMAGES = 5;

// Takes the allowed product fields from the form. An empty PC part field is saved as null
const getProductInput = (body: T) => {
  const input = pickFields(body, [
    "productStatus",
    "productCollection",
    "productName",
    "productBrand",
    "productPrice",
    "productDiscount",
    "productLeftCount",
    "productDesc",
    "componentType",
    "socket",
    "ramType",
    "wattage",
  ]);
  ["componentType", "socket", "ramType", "wattage"].forEach((field) => {
    if (input[field] === "") input[field] = null;
  });
  return input;
};

const getImagePaths = (req: ExtendedRequest): string[] =>
  (req.files ?? []).map((file) => file.path.replace(/\\/g, "/"));

// Works after verifyAuth
adminApiController.verifyAdmin = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    await memberService.checkAdmin(req.member._id);
    next();
  } catch (err) {
    console.log("Error, verifyAdmin:", err);
    sendError(res, err);
  }
};

adminApiController.getDashboard = async (req: Request, res: Response) => {
  try {
    const orders = await orderService.getOrderStats();
    const users = await memberService.getUsers();
    const lowStock = await productService.getLowStock();

    const find = (status: OrderStatus) =>
      orders.find((item) => item._id === status) ?? { count: 0, total: 0 };
    const unpaid = find(OrderStatus.PAUSE);
    const toShip = find(OrderStatus.PROCESS);
    const shipped = find(OrderStatus.SHIPPED);
    const finished = find(OrderStatus.FINISH);

    res.status(HttpCode.OK).json({
      // Only paid orders are sales
      salesTotal: toShip.total + shipped.total + finished.total,
      salesCount: toShip.count + shipped.count + finished.count,
      toShipCount: toShip.count,
      unpaidCount: unpaid.count,
      userCount: users.length,
      lowStock: lowStock,
    });
  } catch (err) {
    console.log("Error, getDashboard:", err);
    sendError(res, err);
  }
};

/** PRODUCTS **/

adminApiController.getProducts = async (req: Request, res: Response) => {
  try {
    const result = await productService.getAllProducts();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProducts:", err);
    sendError(res, err);
  }
};

adminApiController.createProduct = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const input = getProductInput(req.body);
    input.productImages = getImagePaths(req);
    if (!input.productImages.length) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.NO_IMAGE);
    }

    const result = await productService.createNewProduct(input);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error, createProduct:", err);
    sendError(res, err);
  }
};

// Only the sent fields change. "keptImages" is a JSON list of the old images
// that stay; the new files are added after them
adminApiController.updateProduct = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const input = getProductInput(req.body);

    if (req.body.keptImages !== undefined) {
      const product = await productService.getProductForAdmin(req.params.id);
      const keptImages: string[] = JSON.parse(req.body.keptImages);
      input.productImages = [
        ...product.productImages.filter((image) => keptImages.includes(image)),
        ...getImagePaths(req),
      ];
      const count = input.productImages.length;
      if (count < 1 || count > MAX_IMAGES) {
        throw new Errors(HttpCode.BAD_REQUEST, Message.NO_IMAGE);
      }
    }

    const result = await productService.updateChosenProduct(
      req.params.id,
      input,
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, updateProduct:", err);
    sendError(res, err);
  }
};

/** ORDERS **/

adminApiController.getOrders = async (req: Request, res: Response) => {
  try {
    const result = await orderService.getAllOrders();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getOrders:", err);
    sendError(res, err);
  }
};

adminApiController.shipOrder = async (req: Request, res: Response) => {
  try {
    const result = await orderService.shipOrder(req.body.orderId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, shipOrder:", err);
    sendError(res, err);
  }
};

/** USERS **/

adminApiController.getUsers = async (req: Request, res: Response) => {
  try {
    const result = await memberService.getUsers();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getUsers:", err);
    sendError(res, err);
  }
};

adminApiController.updateUser = async (req: Request, res: Response) => {
  try {
    const result = await memberService.updateChosenUser(
      pickFields(req.body, ["_id", "memberStatus"]),
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, updateUser:", err);
    sendError(res, err);
  }
};

export default adminApiController;
