import express from "express";
import {list, edit, decide, download, approvers} from "../controllers/Products.js";
import {verifyUser} from "../middleware/AuthUser.js";

const router = express.Router();
const wrap = handler => (req, res, next) => handler(req, res, next).catch(next);
router.use("/products", wrap(verifyUser));
router.get("/products/approvers", wrap(approvers));
router.get("/products/:id?", wrap(list));
router.post("/products", wrap(edit));
router.patch("/products/:id", wrap(edit));
router.delete("/products/:id", wrap(edit));
router.get("/products/:id/proof", wrap(download));
router.post("/products/:id/:action(approve|reject)",
    express.raw({type: ["image/jpeg", "image/png", "application/pdf"], limit: "5mb"}),
    wrap(decide));

export default router;
