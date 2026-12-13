import { Response } from "express";

export enum HttpCode {
  OK = 200,
  CREATED = 201,
  NOT_MODIFIED = 304,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_SERVER_ERROR = 500,
}

export enum Message {
  SOMETHING_WENT_WRONG = "Something went wrong",
  NO_DATA_FOUND = "No data found!",
  CREATE_FAILED = "Create is failed",
  UPDATE_FAILED = "Update is failed",
  TOKEN_CREATION = "Token creation error!",
  USED_NICK_PHONE = "You are inserting already used nickname or phone number!",
  NO_MEMBER_NICK = "No member found with that nickname!",
  BLOCKED_USER = "You have been blocked! Please contact GameStore support.",
  WRONG_PASSWORD = "Wrong password, please try again!",
  TOO_MANY_LOGINS = "Too many login attempts, please wait and try again!",
  OUT_OF_STOCK = "Some products are out of stock or no longer sold!",
  WRONG_IMAGE = "Only jpg, png or webp images up to 5 MB are allowed!",
  NO_IMAGE = "A product needs 1 to 5 images!",
  FIRST_ORDER_USED = "The first order discount is already used. Please cancel this order and create it again!",
  NOT_ADMIN = "Only the admin can do this!",
  NOT_AUTHENTICATED = "You are not authenticated, please log in first",
}

class Errors extends Error {
  public code: HttpCode;
  public message: Message;
  public waitSeconds?: number; // only for TOO_MANY_LOGINS

  static standard = {
    code: HttpCode.INTERNAL_SERVER_ERROR,
    message: Message.SOMETHING_WENT_WRONG,
  };

  constructor(statusCode: HttpCode, statusMessage: Message) {
    super();
    this.code = statusCode;
    this.message = statusMessage;
  }
}

// Sends the error to the client as JSON: our own Errors keep their code, anything else becomes 500
export const sendError = (res: Response, err: unknown) => {
  if (err instanceof Errors) res.status(err.code).json(err);
  else res.status(Errors.standard.code).json(Errors.standard);
};

export default Errors;
