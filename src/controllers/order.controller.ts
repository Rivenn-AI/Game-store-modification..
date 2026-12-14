import { Request, Response } from "express";
import { HttpCode, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import OrderService from "../models/Order.service";
import { OrderInquiry, OrderUpdateInput } from "../libs/types/order";
import { OrderStatus } from "../libs/enums/order.enum";

const orderService = new OrderService();
const orderController: T = {};

orderController.getOrderPrice = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.getOrderPrice(
      req.member ?? null,
      req.body,
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getOrderPrice:", err);
    sendError(res, err);
  }
};

orderController.createOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.createOrder(req.member, req.body);
    res.status(HttpCode.CREATED).json(result);
  } catch (err) {
    console.log("Error, createOrder:", err);
    sendError(res, err);
  }
};

orderController.getMyOrders = async (req: ExtendedRequest, res: Response) => {
  try {
    const { page, limit, orderStatus } = req.query;
    const inquiry: OrderInquiry = {
      page: Number(page),
      limit: Number(limit),
      orderStatus: orderStatus as OrderStatus,
    };

    const result = await orderService.getMyOrders(req.member, inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMyOrders:", err);
    sendError(res, err);
  }
};

orderController.updateOrder = async (req: ExtendedRequest, res: Response) => {
  try {
    const input: OrderUpdateInput = req.body;
    const result = await orderService.updateOrder(req.member, input);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, updateOrder:", err);
    sendError(res, err);
  }
};

orderController.startPayment = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.startPayment(req.member, req.body.orderId);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, startPayment:", err);
    sendError(res, err);
  }
};

orderController.confirmPayment = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await orderService.confirmPayment(req.member, req.body);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, confirmPayment:", err);
    sendError(res, err);
  }
};

orderController.getAllOrders = async (req: Request, res: Response) => {
  try {
    const result = await orderService.getAllOrders();
    res.render("orders", { orders: result });
  } catch (err) {
    console.log("Error, getAllOrders:", err);
    sendError(res, err);
  }
};

orderController.shipOrder = async (req: Request, res: Response) => {
  try {
    const result = await orderService.shipOrder(req.body.orderId);
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error, shipOrder:", err);
    sendError(res, err);
  }
};

export default orderController;
