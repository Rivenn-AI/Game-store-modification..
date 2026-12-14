import { MemberStatus, MemberType } from "../enums/member.enum";
import mongoose from "mongoose";
import { Request } from "express";
import { Session } from "express-session";

export interface Member {
  _id: mongoose.Types.ObjectId;
  memberType: MemberType;
  memberStatus: MemberStatus;
  memberNick: string;
  memberPhone: string;
  memberEmail?: string;
  memberPassword?: string;
  memberAddress?: string | null;
  memberDesc?: string | null;
  memberImage?: string | null;
  memberPoints: number;
  resetToken?: string;
  resetExpires?: Date;
  passwordChangedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface TokenMember extends Member {
  iat: number;
}

export interface MemberInput {
  memberType?: MemberType;
  memberStatus?: MemberStatus;
  memberNick: string;
  memberPhone: string;
  memberEmail?: string;
  memberPassword: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
  memberPoints?: number;
}

export interface LoginInput {
  memberNick: string;
  memberPassword: string;
}

export interface ResetInput {
  token: string;
  memberPassword: string;
}

export interface MemberUpdateInput {
  _id: mongoose.Types.ObjectId;
  memberStatus?: MemberStatus;
  memberNick?: string;
  memberPhone?: string;
  memberEmail?: string;
  memberPassword?: string;
  memberAddress?: string;
  memberDesc?: string;
  memberImage?: string;
}

export interface AdminRequest extends Request {
  member: Member;
  session: Session & { member: Member };
  file: Express.Multer.File;
  files: Express.Multer.File[];
}

export interface ExtendedRequest extends Request {
  member: Member;
  file: Express.Multer.File;
  files: Express.Multer.File[];
}
