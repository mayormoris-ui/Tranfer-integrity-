import express from "express";
import { getMyWallet } from "../controllers/wallet.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = express.Router();

router.get("/me", authenticate, getMyWallet);

export default router;