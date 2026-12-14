import express, { NextFunction, Request, Response } from "express";
import routerAdmin from "./routerAdmin";
import router from "./router";
import routerAdminApi from "./routerAdminApi";
import path from "path";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import cors from "cors";
import session from "express-session";
import MongoStore from "connect-mongo";
import multer from "multer";
import {
  CLIENT_URLS,
  IS_PRODUCTION,
  MORGAN_FORMAT,
  TRUST_PROXY,
  alertAndRedirect,
} from "./libs/config";
import Errors, { HttpCode, Message, sendError } from "./libs/Errors";
import { requestLimiter } from "./libs/utils/rateLimiter";

const store = MongoStore.create({
  mongoUrl: String(process.env.MONGO_URL),
  collectionName: "sessions",
  stringify: false,
});

/** 1-ENTRANCE **/
const app = express();
app.set("trust proxy", TRUST_PROXY);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("./uploads"));
app.use(morgan(MORGAN_FORMAT));
app.use(
  cors({
    credentials: true,
    origin: CLIENT_URLS,
  }),
);
app.use(requestLimiter);
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

/** 2-SESSIONS **/
app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    cookie: {
      maxAge: 1000 * 3600 * 6,
      httpOnly: true,
      sameSite: "lax",
      secure: IS_PRODUCTION,
    },
    store: store,
    resave: false,
    saveUninitialized: false,
  }),
);

app.use((req, res, next) => {
  res.locals.member = (req.session as any).member;
  next();
});

/** 3-VIEWS **/
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

/** 4-ROUTERS **/
app.use("/admin", routerAdmin);
app.use("/api/admin", routerAdminApi);
app.use("/", router);

/** 5-ERRORS **/
const getError = (err: any): Errors => {
  if (err instanceof Errors) return err;
  if (err instanceof multer.MulterError) {
    return new Errors(HttpCode.BAD_REQUEST, Message.WRONG_IMAGE);
  }
  if (err?.status >= 400 && err.status < 500) {
    return new Errors(HttpCode.BAD_REQUEST, Message.WRONG_REQUEST);
  }
  return new Errors(
    HttpCode.INTERNAL_SERVER_ERROR,
    Message.SOMETHING_WENT_WRONG,
  );
};

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  console.log("Error, app:", err);
  if (res.headersSent) return next(err);

  const error = getError(err);
  if (req.method === "POST" && req.path.startsWith("/admin")) {
    const url =
      req.path === "/admin/signup" ? "/admin/signup" : "/admin/product/all";
    return alertAndRedirect(res, error.message, url);
  }
  sendError(res, error);
});

export default app;
