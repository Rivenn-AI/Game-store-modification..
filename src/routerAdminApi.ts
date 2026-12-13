import express from "express";
const routerAdminApi = express.Router();
import memberController from "./controllers/member.controller";
import adminApiController from "./controllers/adminApi.controller";
import makeUploader from "./libs/utils/uploder";

// Every route below is only for a logged in ADMIN
routerAdminApi.use(memberController.verifyAuth, adminApiController.verifyAdmin);

routerAdminApi.get("/dashboard", adminApiController.getDashboard);

/** Products **/
routerAdminApi.get("/product/all", adminApiController.getProducts);
routerAdminApi.post(
  "/product/create",
  makeUploader("products").array("productImages", 5),
  adminApiController.createProduct,
);
routerAdminApi.post(
  "/product/:id",
  makeUploader("products").array("productImages", 5),
  adminApiController.updateProduct,
);

/** Orders **/
routerAdminApi.get("/order/all", adminApiController.getOrders);
routerAdminApi.post("/order/ship", adminApiController.shipOrder);

/** Users **/
routerAdminApi.get("/user/all", adminApiController.getUsers);
routerAdminApi.post("/user/edit", adminApiController.updateUser);

export default routerAdminApi;
