import { escapeRegExp, shapeIntoMongooseObjectId } from "../libs/config";
import {
  BUILD_ONLY_PARTS,
  ComponentType,
  ProductStatus,
} from "../libs/enums/product.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import {
  Product,
  ProductInput,
  ProductInquiry,
  ProductUpdateInput,
} from "../libs/types/product";
import ProductModel from "../schema/Product.model";
import { ClientSession, Types } from "mongoose";
import ViewService from "./View.service";
import { ViewInput } from "../libs/types/view";
import { ViewGroup } from "../libs/enums/view.enum";

class ProductService {
  private readonly productModel = ProductModel;
  private readonly viewService = new ViewService();

  /** ADMIN **/

  public async getAllProducts(): Promise<Product[]> {
    const result = await this.productModel
      .find()
      .sort({ updatedAt: -1 })
      .exec();
    return result as unknown as Product[];
  }

  public async getProductForAdmin(id: string): Promise<Product> {
    const result = await this.productModel
      .findById(shapeIntoMongooseObjectId(id))
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Product;
  }

  // Products on sale that are almost or completely finished
  public async getLowStock(): Promise<Product[]> {
    const result = await this.productModel
      .find({
        productStatus: ProductStatus.PROCESS,
        productLeftCount: { $lte: 5 },
      })
      .sort({ productLeftCount: 1 })
      .limit(6)
      .exec();
    return result as unknown as Product[];
  }

  public async createNewProduct(input: ProductInput): Promise<Product> {
    try {
      const result = await this.productModel.create(input);
      return result as unknown as Product;
    } catch (err) {
      console.error("Error, model:createNewProduct:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  // Change price, stock count or status of a product
  public async updateChosenProduct(
    id: string,
    input: ProductUpdateInput,
  ): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);
    try {
      const result = await this.productModel
        .findByIdAndUpdate({ _id: productId }, input, {
          new: true,
          runValidators: true,
        })
        .exec();
      if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
      return result as unknown as Product;
    } catch (err) {
      console.log("Error, model:updateChosenProduct:", err);
      if (err instanceof Errors) throw err;
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }
  }

  /** ORDERS **/

  // The product, if it is on sale and has enough pieces in stock
  public async getAvailableProduct(
    id: string,
    quantity: number,
  ): Promise<Product> {
    const result = await this.productModel
      .findOne({
        _id: shapeIntoMongooseObjectId(id),
        productStatus: ProductStatus.PROCESS,
        productLeftCount: { $gte: quantity },
      })
      .exec();
    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.OUT_OF_STOCK);
    return result as unknown as Product;
  }

  // Checking and reducing happen in one query, so two customers
  // cannot buy the same last piece
  public async takeFromStock(
    productId: Types.ObjectId,
    quantity: number,
    session: ClientSession,
  ): Promise<void> {
    const result = await this.productModel
      .findOneAndUpdate(
        {
          _id: productId,
          productStatus: ProductStatus.PROCESS,
          productLeftCount: { $gte: quantity },
        },
        { $inc: { productLeftCount: -quantity } },
        { new: true, session: session },
      )
      .exec();
    if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.OUT_OF_STOCK);
  }

  /** CLIENT **/

  // Only products with PROCESS status are shown to customers
  public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {
    const match: T = {
      productStatus: ProductStatus.PROCESS,
      componentType: { $nin: BUILD_ONLY_PARTS },
    };

    if (inquiry.productCollection) {
      match.productCollection = inquiry.productCollection;
    }
    if (inquiry.productBrand) {
      match.productBrand = inquiry.productBrand;
    }
    if (inquiry.search) {
      match.productName = { $regex: new RegExp(escapeRegExp(inquiry.search), "i") };
    }

    // Price (with the discount) goes from low to high,
    // everything else from new/popular first
    const sort: T =
      inquiry.order === "productPrice"
        ? { salePrice: 1 }
        : { [inquiry.order]: -1 };
    const salePrice = {
      $multiply: [
        "$productPrice",
        { $subtract: [100, { $ifNull: ["$productDiscount", 0] }] },
      ],
    };

    const result = await this.productModel
      .aggregate([
        { $match: match },
        { $addFields: { salePrice: salePrice } },
        { $sort: sort },
        { $skip: (inquiry.page - 1) * inquiry.limit },
        { $limit: inquiry.limit },
        { $project: { salePrice: 0 } },
      ])
      .exec();

    return result as unknown as Product[];
  }

  // Everything the "Build your own PC" page can use, cheapest first
  public async getParts(): Promise<Product[]> {
    const result = await this.productModel
      .find({
        productStatus: ProductStatus.PROCESS,
        componentType: { $in: Object.values(ComponentType) },
      })
      .sort({ productPrice: 1 })
      .exec();
    return result as unknown as Product[];
  }

  // A logged in member's first visit adds 1 to productViews
  public async getProduct(
    memberId: Types.ObjectId | null,
    id: string,
  ): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);

    let result = await this.productModel
      .findOne({
        _id: productId,
        productStatus: ProductStatus.PROCESS,
      })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    if (memberId) {
      const input: ViewInput = {
        memberId: memberId,
        viewRefId: productId,
        viewGroup: ViewGroup.PRODUCT,
      };
      const existView = await this.viewService.checkViewExistence(input);

      if (!existView) {
        await this.viewService.insertMemberView(input);
        result = await this.productModel
          .findByIdAndUpdate(
            productId,
            { $inc: { productViews: +1 } },
            { new: true },
          )
          .exec();
      }
      if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    return result as unknown as Product;
  }
}

export default ProductService;
