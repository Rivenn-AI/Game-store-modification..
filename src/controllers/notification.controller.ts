import { Response } from "express";
import { HttpCode, sendError } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import NotificationService from "../models/Notification.service";

const notificationService = new NotificationService();
const notificationController: T = {};

notificationController.getMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const result = await notificationService.getMyNotifications(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMyNotifications:", err);
    sendError(res, err);
  }
};

notificationController.readMyNotifications = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    await notificationService.readMyNotifications(req.member);
    res.status(HttpCode.OK).json({ read: true });
  } catch (err) {
    console.log("Error, readMyNotifications:", err);
    sendError(res, err);
  }
};

export default notificationController;
