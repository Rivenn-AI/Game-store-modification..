import { Request, Response, NextFunction, CookieOptions } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import AuthService from "../models/Auth.service";
import {
  ExtendedRequest,
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from "../libs/types/member";
import Errors, { HttpCode, Message, sendError } from "../libs/Errors";
import { AUTH_TIME, IS_PRODUCTION, pickFields } from "../libs/config";
import {
  clearLoginAttempts,
  countLoginAttempt,
} from "../libs/utils/loginLimiter";

const memberService = new MemberService();
const authService = new AuthService();
const memberController: T = {};

const tokenCookie: CookieOptions = {
  maxAge: AUTH_TIME * 3600 * 1000,
  httpOnly: true,
  sameSite: "lax",
  secure: IS_PRODUCTION,
};

memberController.getStore = async (req: Request, res: Response) => {
  try {
    const result = await memberService.getStore();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getStore:", err);
    sendError(res, err);
  }
};

memberController.signup = async (req: Request, res: Response) => {
  try {
    const input: MemberInput = pickFields(req.body, [
      "memberNick",
      "memberPhone",
      "memberEmail",
      "memberPassword",
      "memberAddress",
      "memberDesc",
    ]);
    if (req.file) input.memberImage = req.file.path.replace(/\\/g, "/");

    const result: Member = await memberService.signup(input);
    const token = await authService.createToken(result);

    res.cookie("accessToken", token, tokenCookie);
    res.status(HttpCode.CREATED).json({ member: result, accessToken: token });
  } catch (err) {
    console.log("Error, signup:", err);
    sendError(res, err);
  }
};

memberController.login = async (req: Request, res: Response) => {
  try {
    const input: LoginInput = req.body;
    countLoginAttempt(req.ip, input.memberNick);
    const result = await memberService.login(input);
    clearLoginAttempts(req.ip, input.memberNick);
    const token = await authService.createToken(result);

    res.cookie("accessToken", token, tokenCookie);
    res.status(HttpCode.OK).json({ member: result, accessToken: token });
  } catch (err) {
    console.log("Error, login:", err);
    sendError(res, err);
  }
};

memberController.forgotPassword = async (req: Request, res: Response) => {
  try {
    await memberService.forgotPassword(String(req.body.memberEmail ?? ""));
    res.status(HttpCode.OK).json({ sent: true });
  } catch (err) {
    console.log("Error, forgotPassword:", err);
    sendError(res, err);
  }
};

memberController.resetPassword = async (req: Request, res: Response) => {
  try {
    await memberService.resetPassword({
      token: String(req.body.token ?? ""),
      memberPassword: String(req.body.memberPassword ?? ""),
    });
    res.clearCookie("accessToken");
    res.status(HttpCode.OK).json({ changed: true });
  } catch (err) {
    console.log("Error, resetPassword:", err);
    sendError(res, err);
  }
};

memberController.logout = (req: ExtendedRequest, res: Response) => {
  res.cookie("accessToken", null, { ...tokenCookie, maxAge: 0 });
  res.status(HttpCode.OK).json({ logout: true });
};

memberController.getMemberDetail = async (
  req: ExtendedRequest,
  res: Response,
) => {
  try {
    const result = await memberService.getMemberDetail(req.member);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getMemberDetail:", err);
    sendError(res, err);
  }
};

memberController.updateMember = async (req: ExtendedRequest, res: Response) => {
  try {
    const input: MemberUpdateInput = pickFields(req.body, [
      "memberNick",
      "memberPhone",
      "memberEmail",
      "memberAddress",
      "memberDesc",
    ]);
    if (req.file) input.memberImage = req.file.path.replace(/\\/g, "/");

    const result = await memberService.updateMember(req.member, input);
    res.status(HttpCode.OK).json({ result: result });
  } catch (err) {
    console.log("Error, updateMember:", err);
    sendError(res, err);
  }
};

memberController.getTopUsers = async (req: Request, res: Response) => {
  try {
    const result = await memberService.getTopUsers();
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    console.log("Error, getTopUsers:", err);
    sendError(res, err);
  }
};

const getAuthMember = async (req: Request): Promise<Member | null> => {
  const token = req.cookies["accessToken"];
  if (!token) return null;

  const member = await authService.checkAuth(token);
  if (member) await memberService.checkMemberStatus(member);
  return member;
};

memberController.verifyAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const member = await getAuthMember(req);
    if (!member) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
    req.member = member;
    next();
  } catch (err) {
    console.log("Error, verifyAuth:", err);
    if (err instanceof Errors) res.clearCookie("accessToken");
    sendError(res, err);
  }
};

memberController.retrieveAuth = async (
  req: ExtendedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const member = await getAuthMember(req);
    if (member) req.member = member;
  } catch (err) {
    console.log("Error, retrieveAuth:", err);
  }
  next();
};

export default memberController;
