import nodemailer from "nodemailer";
import { IS_PRODUCTION } from "../config";
import Errors, { HttpCode, Message } from "../Errors";

const isMailOn = () =>
  Boolean(process.env.MAIL_USER && process.env.MAIL_PASSWORD);

export const checkMail = () => {
  if (!isMailOn() && IS_PRODUCTION) {
    throw new Errors(HttpCode.SERVICE_UNAVAILABLE, Message.MAIL_OFF);
  }
};

export const sendMail = async (to: string, subject: string, text: string) => {
  if (!isMailOn()) {
    console.log(`Mail is off, the letter for ${to}:\n${text}`);
    return;
  }

  const port = Number(process.env.MAIL_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST || "smtp.gmail.com",
    port: port,
    secure: port === 465,
    requireTLS: port !== 465 && IS_PRODUCTION,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: { name: "GameStore", address: String(process.env.MAIL_USER) },
    to: to,
    subject: subject,
    text: text,
  });
};
