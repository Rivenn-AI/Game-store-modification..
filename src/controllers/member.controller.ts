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
import { AUTH_TIME, pickFields } from "../libs/config";
import {
  clearLoginAttempts,
  countLoginAttempt,
} from "../libs/utils/loginLimiter";

const memberService = new MemberService();
const authService = new AuthService();
const memberController: T = {};

// httpOnly: JavaScript in the browser cannot read (or steal) the token
const tokenCookie: CookieOptions = {
  maxAge: AUTH_TIME * 3600 * 1000,
  httpOnly: true,
  sameSite: "lax",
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

memberController.logout = (req: ExtendedRequest, res: Response) => {
  res.cookie("accessToken", null, { maxAge: 0, httpOnly: true });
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
      "memberAddress",
      "memberDesc",
    ]);
    // Without a new file the old photo stays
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

// Reads the member from the token cookie. The token can be older than a block,
// so the member's current status is always checked in the database too.
const getAuthMember = async (req: Request): Promise<Member | null> => {
  const token = req.cookies["accessToken"];
  if (!token) return null;

  const member = await authService.checkAuth(token);
  if (member) await memberService.checkMemberStatus(member._id);
  return member;
};

// Only logged in (and not blocked) members can pass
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
    // Remove a bad or blocked token from the browser
    if (err instanceof Errors) res.clearCookie("accessToken");
    sendError(res, err);
  }
};

// Guests can pass too; a blocked member is treated as a guest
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
