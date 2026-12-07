import { Router } from "express";
import { getPool } from "../../db/pool";
import { unauthorized } from "../../errors";
import { requireAuth } from "../../middleware/auth";
import { dashboardHandler } from "../dashboard/dashboard.routes";
import { markTopicCompleteById } from "./content.service";

/** Grouped dashboard read model and progress routes (SRS 4.4, layer "learning content"). */
export const learningRouter = Router();

learningRouter.use(requireAuth);

learningRouter.get("/dashboard", dashboardHandler);

learningRouter.post("/topics/:progressId/complete", async (req, res, next) => {
  try {
    const studentId = req.claims?.sub;
    if (!studentId) {
      next(unauthorized());
      return;
    }
    const result = await markTopicCompleteById(
      getPool(),
      studentId,
      req.params.progressId,
    );
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});