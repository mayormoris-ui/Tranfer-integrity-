import express from "express";

import { createTransfer, readTransferStatus } from "../controllers/transfer.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = express.Router();

// All transfer requests must be authenticated.
router.post("/", authenticate, createTransfer);
router.get("/status", authenticate, readTransferStatus);

export default router;
