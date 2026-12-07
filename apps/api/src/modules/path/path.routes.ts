import { Router } from "express";
import type { Level } from "@ai-mentor/shared";
import { getPool } from "../../db/pool";
import { badRequest, unauthorized } from "../../errors";
import { requireAuth } from "../../middleware/auth";
import { aiRateLimit } from "../../middleware/rateLimit";
import { listPathsHandler, pathDashboardHandler } from "../dashboard/dashboard.routes";
import {
  generateLessonCheckQuestions,
  getTopicLesson,
  getTopicOutline,
  submitLessonCheck,
} from "../learning/content.service";

export const pathRouter = Router();

pathRouter.use(requireAuth);

function parseLevel(raw: unknown): Level {
  const n = Number(raw);
  if (n === 0 || n === 1 || n === 2 || n === 3) return n;
  throw badRequest("level must be an integer between 0 and 3");
}

function getStudentId(req: { claims?: { sub?: string } }): string {
  const sub = req.claims?.sub;
  if (!sub) throw unauthorized();
  return sub;
}

pathRouter.post("/generate", (_req, _res, next) => {
  next(badRequest("Use /api/v1/path or dashboard endpoints to view generated paths"));
});
pathRouter.get("/", listPathsHandler);
pathRouter.get("/:pathId", pathDashboardHandler);

pathRouter.get("/:pathId/items/:itemId/outline", aiRateLimit, async (req, res, next) => {
  try {
    const studentId = getStudentId(req);
    const skillKey = String(req.query.skillKey ?? req.params.itemId ?? "");
    const level = parseLevel(req.query.level ?? 1);
    const outline = await getTopicOutline(
      getPool(),
      studentId,
      req.params.pathId,
      skillKey,
      level,
    );
    res.status(200).json({ success: true, data: outline });
  } catch (err) {
    next(err);
  }
});

pathRouter.get("/:pathId/lessons/:lessonId", aiRateLimit, async (req, res, next) => {
  try {
    const studentId = getStudentId(req);
    const skillKey = String(req.query.skillKey ?? "");
    const topic = String(req.query.topic ?? req.params.lessonId ?? "");
    const level = parseLevel(req.query.level ?? 1);
    const lesson = await getTopicLesson(
      getPool(),
      studentId,
      req.params.pathId,
      { skillKey, topic, level },
    );
    res.status(200).json({ success: true, data: lesson });
  } catch (err) {
    next(err);
  }
});

pathRouter.get("/:pathId/lessons/:lessonId/check", aiRateLimit, async (req, res, next) => {
  try {
    const studentId = getStudentId(req);
    const skillKey = String(req.query.skillKey ?? "");
    const topic = String(req.query.topic ?? req.params.lessonId ?? "");
    const level = parseLevel(req.query.level ?? 1);
    const seedSalt = req.query.retake ? String(req.query.retake) : undefined;
    const { questions } = await generateLessonCheckQuestions(
      getPool(),
      studentId,
      req.params.pathId,
      { skillKey, topic, level, seedSalt },
    );
    res.status(200).json({ success: true, data: { questions } });
  } catch (err) {
    next(err);
  }
});

pathRouter.post("/:pathId/lessons/:lessonId/check", async (req, res, next) => {
  try {
    const studentId = getStudentId(req);
    const topic = String(req.body?.topic ?? req.query?.topic ?? req.params.lessonId ?? "");
    const result = await submitLessonCheck(
      getPool(),
      studentId,
      req.params.pathId,
      topic,
      req.body,
    );
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});