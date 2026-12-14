import MemberModel from "../schema/Member.model";
import {
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
  ResetInput,
  TokenMember,
} from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import * as bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import mongoose, { ClientSession } from "mongoose";
import { checkMail, sendMail } from "../libs/utils/mailer";
import {
  CLIENT_URLS,
  EMAIL_FORMAT,
  MIN_PASSWORD_LENGTH,
  PHONE_FORMAT,
  RESET_MINUTES,
  shapeIntoMongooseObjectId,
} from "../libs/config";

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

class MemberService {
  private readonly memberModel = MemberModel;

  private checkSignupInput(input: MemberInput): void {
    input.memberNick = String(input.memberNick ?? "").trim();
    input.memberPhone = String(input.memberPhone ?? "").trim();
    input.memberPassword = String(input.memberPassword ?? "");
    if (!input.memberNick) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_NICK);
    }
    if (!PHONE_FORMAT.test(input.memberPhone)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_PHONE);
    }
    if (input.memberPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SHORT_PASSWORD);
    }
  }

  private cleanEmail(email: unknown): string {
    const result = String(email ?? "").trim().toLowerCase();
    if (result.length > 254 || !EMAIL_FORMAT.test(result)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_EMAIL);
    }
    return result;
  }

  /** ADMIN **/

  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .findOne({ memberType: MemberType.ADMIN })
      .exec();
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    this.checkSignupInput(input);

    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

    try {
      const result = await this.memberModel.create(input);
      result.memberPassword = "";
      return result as unknown as Member;
    } catch (err) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  public async processLogin(input: LoginInput): Promise<Member> {
    const member = await this.memberModel
      .findOne(
        { memberNick: String(input.memberNick), memberType: MemberType.ADMIN },
        { memberNick: 1, memberPassword: 1 },
      )
      .exec();

    if (!member) {
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    }

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword as string,
    );

    if (!isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    }

    const result = await this.memberModel.findById(member._id).exec();
    if (!result) {
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    }
    return result as unknown as Member;
  }

  public async checkAdmin(memberId: Member["_id"]): Promise<void> {
    const admin = await this.memberModel
      .findOne({
        _id: shapeIntoMongooseObjectId(memberId),
        memberType: MemberType.ADMIN,
      })
      .exec();
    if (!admin) throw new Errors(HttpCode.FORBIDDEN, Message.NOT_ADMIN);
  }

  public async getUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({ memberType: MemberType.USER })
      .exec();
    return result as unknown as Member[];
  }

  public async getStore(): Promise<Member> {
    const result = await this.memberModel
      .findOne({ memberType: MemberType.ADMIN })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  public async getTopUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({ memberStatus: MemberStatus.ACTIVE, memberPoints: { $gte: 1 } })
      .select("-memberPhone -memberAddress")
      .sort({ memberPoints: -1 })
      .limit(4)
      .exec();
    return result as unknown as Member[];
  }

  public async updateChosenUser(input: MemberUpdateInput): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(String(input._id));
    const result = await this.memberModel
      .findOneAndUpdate(
        { _id: memberId, memberType: MemberType.USER },
        { memberStatus: input.memberStatus },
        { returnDocument: "after", runValidators: true },
      )
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
    return result as unknown as Member;
  }

  /** CLIENT **/

  public async signup(input: MemberInput): Promise<Member> {
    this.checkSignupInput(input);
    if (input.memberEmail) input.memberEmail = this.cleanEmail(input.memberEmail);
    else delete input.memberEmail;

    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

    try {
      const result = await this.memberModel.create(input);
      result.memberPassword = "";
      return result as unknown as Member;
    } catch (err) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
    }
  }

  public async login(input: LoginInput): Promise<Member> {
    const member = await this.memberModel
      .findOne(
        {
          memberNick: String(input.memberNick),
          memberStatus: { $ne: MemberStatus.DELETE },
        },
        { memberNick: 1, memberPassword: 1, memberStatus: 1 },
      )
      .exec();

    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
    if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword as string,
    );
    if (!isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    }

    const result = await this.memberModel
      .findById(member._id)
      .select("+memberEmail")
      .lean()
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    return result as unknown as Member;
  }

  public async forgotPassword(email: string): Promise<void> {
    checkMail();
    const memberEmail = this.cleanEmail(email);
    const token = randomBytes(32).toString("hex");
    const now = Date.now();
    const lifeTime = RESET_MINUTES * 60 * 1000;
    const oneMinute = 60 * 1000;

    const member = await this.memberModel
      .findOneAndUpdate(
        {
          memberEmail: memberEmail,
          memberStatus: MemberStatus.ACTIVE,
          $or: [
            { resetExpires: null },
            { resetExpires: { $lt: new Date(now + lifeTime - oneMinute) } },
          ],
        },
        {
          resetToken: hashToken(token),
          resetExpires: new Date(now + lifeTime),
        },
      )
      .exec();
    if (!member) return;

    const text = [
      `Hello, ${member.memberNick}!`,
      "",
      "Open this link to set a new GameStore password:",
      `${CLIENT_URLS[0]}/reset-password#${token}`,
      "",
      `The link works once, for ${RESET_MINUTES} minutes.`,
      "If you did not ask for it, ignore this letter.",
    ].join("\n");
    sendMail(memberEmail, "Reset your GameStore password", text).catch((err) =>
      console.log("Error, sendMail:", err),
    );
  }

  public async resetPassword(input: ResetInput): Promise<void> {
    if (input.memberPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SHORT_PASSWORD);
    }

    const salt = await bcrypt.genSalt();
    const password = await bcrypt.hash(input.memberPassword, salt);
    const changedAt = new Date();
    changedAt.setMilliseconds(0);

    const member = await this.memberModel
      .findOneAndUpdate(
        {
          resetToken: hashToken(input.token),
          resetExpires: { $gt: new Date() },
          memberStatus: MemberStatus.ACTIVE,
        },
        {
          $set: { memberPassword: password, passwordChangedAt: changedAt },
          $unset: { resetToken: 1, resetExpires: 1 },
        },
      )
      .exec();
    if (!member) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_RESET_LINK);
    }

    await mongoose.connection
      .collection("sessions")
      .deleteMany({ "session.member._id": member._id });
  }

  public async checkMemberStatus(tokenMember: TokenMember): Promise<void> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(tokenMember._id), {
        memberStatus: 1,
        passwordChangedAt: 1,
      })
      .lean()
      .exec();

    if (!member || member.memberStatus === MemberStatus.DELETE) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
    if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }

    const changedAt = member.passwordChangedAt?.getTime() ?? 0;
    if (tokenMember.iat * 1000 < changedAt) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
  }

  public async getMemberDetail(member: Member): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOne({ _id: memberId, memberStatus: MemberStatus.ACTIVE })
      .select("+memberEmail")
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result as unknown as Member;
  }

  public async updateMember(
    member: Member,
    input: MemberUpdateInput,
  ): Promise<Member> {
    if (input.memberNick === "" || input.memberPhone === "") {
      throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
    }

    if (input.memberEmail) input.memberEmail = this.cleanEmail(input.memberEmail);
    else delete input.memberEmail;

    const memberId = shapeIntoMongooseObjectId(member._id);
    try {
      const result = await this.memberModel
        .findOneAndUpdate({ _id: memberId }, input, { returnDocument: "after" })
        .select("+memberEmail")
        .exec();
      return result as unknown as Member;
    } catch (err) {
      console.log("Error, model:updateMember:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
    }
  }

  public async addUserPoint(
    member: Member,
    point: number,
    session?: ClientSession,
  ): Promise<Member | null> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOneAndUpdate(
        {
          _id: memberId,
          memberType: MemberType.USER,
          memberStatus: MemberStatus.ACTIVE,
        },
        { $inc: { memberPoints: point } },
        { returnDocument: "after", session: session },
      )
      .exec();
    return result as unknown as Member | null;
  }
}

export default MemberService;
