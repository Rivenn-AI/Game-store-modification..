import { Response } from "express";
import Errors, { HttpCode } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import NotificationService from "../models/Notification.service";

const notificationService = new NotificationService();
const notificationController: T = {};

// 1. Mening xabarlarim
notificationController.getMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("getMyNotifications");
    const result = await notificationService.getMyNotifications(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMyNotifications:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

// 2. Xabarlarni o'qilgan deb belgilash
notificationController.readMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    console.log("readMyNotifications");
    await notificationService.readMyNotifications(req.member);
    res.status(HttpCode.OK).json({ read: true });
  } catch (err) {
    console.log("Error, readMyNotifications:", err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default notificationController;
