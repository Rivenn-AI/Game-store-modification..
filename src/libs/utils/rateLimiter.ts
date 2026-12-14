import { NextFunction, Request, Response } from "express";
import Errors, { HttpCode, Message } from "../Errors";

interface Visitor {
  count: number;
  endsAt: number;
}

const limitRequests = (maxRequests: number, minutes: number) => {
  const visitors = new Map<string, Visitor>();
  const windowTime = minutes * 60 * 1000;

  setInterval(() => {
    const now = Date.now();
    visitors.forEach((visitor, ip) => {
      if (visitor.endsAt < now) visitors.delete(ip);
    });
  }, windowTime).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip = String(req.ip);

    let visitor = visitors.get(ip);
    if (!visitor || visitor.endsAt < now) {
      visitor = { count: 0, endsAt: now + windowTime };
      visitors.set(ip, visitor);
    }
    visitor.count++;
    if (visitor.count <= maxRequests) return next();

    const error = new Errors(
      HttpCode.TOO_MANY_REQUESTS,
      Message.TOO_MANY_REQUESTS,
    );
    error.waitSeconds = Math.ceil((visitor.endsAt - now) / 1000);
    res.setHeader("Retry-After", error.waitSeconds);
    next(error);
  };
};

export const requestLimiter = limitRequests(300, 1);
export const signupLimiter = limitRequests(20, 60);
export const updateLimiter = limitRequests(30, 60);
export const passwordLimiter = limitRequests(10, 60);
