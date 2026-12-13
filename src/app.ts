import express, { NextFunction, Request, Response } from "express";
import routerAdmin from "./routerAdmin";
import router from "./router";
import routerAdminApi from "./routerAdminApi";
import path from "path";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import cors from "cors";
import session from "express-session";
import ConnectMongoDB from "connect-mongodb-session";
import multer from "multer";
import { MORGAN_FORMAT, alertAndRedirect } from "./libs/config";
import Errors, { HttpCode, Message, sendError } from "./libs/Errors";

const MongoDBStore = ConnectMongoDB(session);
const store = new MongoDBStore({
  uri: String(process.env.MONGO_URL),
  collection: "sessions",
});

/** 1-ENTRANCE **/
const app = express();
// The browser must not guess file types (an uploaded file stays an image)
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("./uploads"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(
  cors({
    credentials: true,
    origin: true, // reflect the request's origin; "*" is rejected by browsers when credentials are used
  }),
);
app.use(cookieParser());
app.use(morgan(MORGAN_FORMAT));

/** 2-SESSIONS **/
app.use(
  session({
    secret: String(process.env.SESSION_SECRET),
    cookie: {
      maxAge: 1000 * 3600 * 6, // 6 hours
      httpOnly: true,
      sameSite: "lax",
    },
    store: store,
    resave: false,
    saveUninitialized: false, // no empty sessions in the database for guests
  }),
);

// Makes the logged in admin available in every EJS view
app.use((req, res, next) => {
  res.locals.member = (req.session as any).member;
  next();
});

/** 3-VIEWS **/
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

/** 4-ROUTERS **/
app.use("/admin", routerAdmin); // Admin pages (EJS)
app.use("/api/admin", routerAdminApi); // Admin REST API for the React app
app.use("/", router); // REST API for the React app

/** 5-UPLOAD ERRORS **/
// A wrong or too big image stops in multer, before any controller
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!(err instanceof multer.MulterError) && !(err instanceof Errors)) {
    return next(err);
  }
  if (req.path.startsWith("/admin")) {
    const url =
      req.path === "/admin/signup" ? "/admin/signup" : "/admin/product/all";
    return alertAndRedirect(res, Message.WRONG_IMAGE, url);
  }
  sendError(res, new Errors(HttpCode.BAD_REQUEST, Message.WRONG_IMAGE));
});

export default app;
