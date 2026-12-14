import MemberModel from "../schema/Member.model";
import {
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import * as bcrypt from "bcryptjs";
import { ClientSession } from "mongoose";
import {
  MIN_PASSWORD_LENGTH,
  PHONE_FORMAT,
  shapeIntoMongooseObjectId,
} from "../libs/config";

class MemberService {
  private readonly memberModel = MemberModel;

  /** ADMIN **/

  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .findOne({ memberType: MemberType.ADMIN })
      .exec();
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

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
        { new: true, runValidators: true },
      )
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
    return result as unknown as Member;
  }

  /** CLIENT **/

  public async signup(input: MemberInput): Promise<Member> {
    if (!input.memberNick || !input.memberPhone || !input.memberPassword) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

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

    const result = await this.memberModel.findById(member._id).lean().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    return result as unknown as Member;
  }

  public async checkMemberStatus(memberId: Member["_id"]): Promise<void> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId), { memberStatus: 1 })
      .lean()
      .exec();

    if (!member || member.memberStatus === MemberStatus.DELETE) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    }
    if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }
  }

  public async getMemberDetail(member: Member): Promise<Member> {
    const memberId = shapeIntoMongooseObjectId(member._id);
    const result = await this.memberModel
      .findOne({ _id: memberId, memberStatus: MemberStatus.ACTIVE })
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

    const memberId = shapeIntoMongooseObjectId(member._id);
    try {
      const result = await this.memberModel
        .findOneAndUpdate({ _id: memberId }, input, { new: true })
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
        { new: true, session: session },
      )
      .exec();
    return result as unknown as Member | null;
  }
}

export default MemberService;
