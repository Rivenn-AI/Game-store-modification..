import { Request, Response } from "express";
import Errors, { HttpCode, Message, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from "../models/Product.service";
import { ProductInput, ProductInquiry } from "../libs/types/product";
import { AdminRequest, ExtendedRequest } from "../libs/types/member";
import { ProductBrand, ProductCollection } from "../libs/enums/product.enum";
import { alertAndRedirect, getPaging } from "../libs/config";

const productService = new ProductService();
const productController: T = {};

const PRODUCT_ORDERS = ["createdAt", "productPrice", "productViews"];

/** CLIENT (React) API **/

productController.getProducts = async (req: Request, res: Response) => {
  try {
    const { order, productCollection, productBrand, search } = req.query;

    const inquiry: ProductInquiry = {
      order: PRODUCT_ORDERS.includes(String(order))
        ? String(order)
        : "createdAt",
      ...getPaging(req.query),
    };
    if (productCollection) {
      inquiry.productCollection = String(productCollection) as ProductCollection;
    }
    if (productBrand) inquiry.productBrand = String(productBrand) as ProductBrand;
    if (search) inquiry.search = String(search);

    const result = await productService.getProducts(inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProducts:", err);
    sendError(res, err);
  }
};

productController.getParts = async (req: Request, res: Response) => {
  try {
    const result = await productService.getParts();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getParts:", err);
    sendError(res, err);
  }
};

productController.getProduct = async (req: ExtendedRequest, res: Response) => {
  try {
    const memberId = req.member?._id ?? null;
    const result = await productService.getProduct(memberId, req.params.id);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProduct:", err);
    sendError(res, err);
  }
};

/** ADMIN PAGES **/

productController.getAllProducts = async (req: Request, res: Response) => {
  try {
    const data = await productService.getAllProducts();
    res.render("products", { products: data });
  } catch (err) {
    console.log("Error, getAllProducts:", err);
    sendError(res, err);
  }
};

productController.createNewProduct = async (
  req: AdminRequest,
  res: Response,
) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || !files.length) {
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);
    }

    const data: ProductInput = req.body;
    data.productImages = files.map((file) => file.path.replace(/\\/g, "/"));

    await productService.createNewProduct(data);
    alertAndRedirect(res, "Successfully created!", "/admin/product/all");
  } catch (err) {
    console.log("Error, createNewProduct:", err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    alertAndRedirect(res, message, "/admin/product/all");
  }
};

productController.updateChosenProduct = async (req: Request, res: Response) => {
  try {
    const result = await productService.updateChosenProduct(
      req.params.id,
      req.body,
    );
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error, updateChosenProduct:", err);
    sendError(res, err);
  }
};

export default productController;
