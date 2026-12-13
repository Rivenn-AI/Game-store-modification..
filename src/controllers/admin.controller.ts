import { Request, Response, NextFunction } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import { AdminRequest, LoginInput, MemberInput } from "../libs/types/member";
import { MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode, Message, sendError } from "../libs/Errors";
import { alertAndRedirect, pickFields } from "../libs/config";
import {
  clearLoginAttempts,
  countLoginAttempt,
} from "../libs/utils/loginLimiter";

const memberService = new MemberService();
const adminController: T = {};

adminController.goHome = (req: Request, res: Response) => {
  res.render("home");
};

adminController.getSignup = (req: Request, res: Response) => {
  res.render("signup");
};

adminController.getLogin = (req: Request, res: Response) => {
  res.render("login");
};

adminController.processSignup = async (req: AdminRequest, res: Response) => {
  try {
    if (!req.file) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }

    const newMember: MemberInput = pickFields(req.body, [
      "memberNick",
      "memberPhone",
      "memberPassword",
    ]);
    newMember.memberImage = req.file.path.replace(/\\/g, "/");
    newMember.memberType = MemberType.ADMIN;

    const result = await memberService.processSignup(newMember);

    req.session.member = result;
    req.session.save(() => res.redirect("/admin/product/all"));
  } catch (err) {
    console.log("Error, processSignup:", err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    alertAndRedirect(res, message, "/admin/signup");
  }
};

adminController.processLogin = async (req: AdminRequest, res: Response) => {
  try {
    const input: LoginInput = req.body;
    countLoginAttempt(req.ip, input.memberNick);
    const result = await memberService.processLogin(input);
    clearLoginAttempts(req.ip, input.memberNick);

    req.session.member = result;
    req.session.save(() => res.redirect("/admin/product/all"));
  } catch (err) {
    console.log("Error, processLogin:", err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
    alertAndRedirect(res, message, "/admin/login");
  }
};

adminController.logout = (req: AdminRequest, res: Response) => {
  req.session.destroy(() => res.redirect("/admin"));
};

adminController.getUsers = async (req: Request, res: Response) => {
  try {
    const result = await memberService.getUsers();
    res.render("users", { users: result });
  } catch (err) {
    console.log("Error, getUsers:", err);
    res.redirect("/admin/login");
  }
};

// Changes a user's status, for example to BLOCK
adminController.updateChosenUser = async (req: Request, res: Response) => {
  try {
    const result = await memberService.updateChosenUser(
      pickFields(req.body, ["_id", "memberStatus"]),
    );
    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log("Error, updateChosenUser:", err);
    sendError(res, err);
  }
};

adminController.checkAuthSession = (req: AdminRequest, res: Response) => {
  const text = req.session?.member
    ? req.session.member.memberNick
    : Message.NOT_AUTHENTICATED;
  res.send(`<script> alert("${text}"); </script>`);
};

// Only a logged in ADMIN can pass
adminController.verifyAdmin = (
  req: AdminRequest,
  res: Response,
  next: NextFunction,
) => {
  if (req.session?.member?.memberType === MemberType.ADMIN) {
    req.member = req.session.member;
    next();
  } else {
    alertAndRedirect(res, Message.NOT_AUTHENTICATED, "/admin/login");
  }
};

export default adminController;
