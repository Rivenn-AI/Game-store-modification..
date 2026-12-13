import { Request, Response } from "express";
import Errors, { HttpCode, Message, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from "../models/Product.service";
import { ProductInput, ProductInquiry } from "../libs/types/product";
import { AdminRequest, ExtendedRequest } from "../libs/types/member";
import { ProductBrand, ProductCollection } from "../libs/enums/product.enum";
import { alertAndRedirect } from "../libs/config";

const productService = new ProductService();
const productController: T = {};

/** CLIENT (React) API **/

// Product list with category, brand and search filters
productController.getProducts = async (req: Request, res: Response) => {
  try {
    const { page, limit, order, productCollection, productBrand, search } =
      req.query;

    const inquiry: ProductInquiry = {
      order: String(order),
      page: Number(page),
      limit: Number(limit),
    };
    if (productCollection) {
      inquiry.productCollection = productCollection as ProductCollection;
    }
    if (productBrand) inquiry.productBrand = productBrand as ProductBrand;
    if (search) inquiry.search = String(search);

    const result = await productService.getProducts(inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getProducts:", err);
    sendError(res, err);
  }
};

// Parts for the "Build your own PC" page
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
    // memberId is set by retrieveAuth only when the user is logged in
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

// A new product needs at least one image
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
