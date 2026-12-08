import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { ensureCatalog, roleSkills } from "../../db/catalog";
import { query } from "../../db/pool";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { suggestRoles, selectRole } from "./roles.service";

const handle =
  (fn: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res).catch(next);
  };

export const rolesRouter = Router();
rolesRouter.use(requireAuth);

/** Roles are data: one JSON seed file per role, loaded without code changes (FR-A04). */
rolesRouter.get(
  "/",
  handle(async (_req, res) => {
    await ensureCatalog();
    const rows = await query<{ role_id: string; role_name: string; description: string }>(
      "SELECT role_id, role_name, description FROM roles ORDER BY role_name",
    );
    const roles = await Promise.all(rows.map(async (role) => ({
      roleId: role.role_id,
      roleName: role.role_name,
      description: role.description,
      skills: await roleSkills(role.role_id),
    })));
    res.json({ roles });
  }),
);

rolesRouter.get(
  "/suggest",
  handle(async (req, res) => {
    res.json(await suggestRoles(req.claims!.sub));
  }),
);

rolesRouter.post(
  "/select",
  validateBody(z.object({ roleId: z.string().uuid() })),
  handle(async (req, res) => {
    const { roleId } = res.locals.body as { roleId: string };
    res.json(await selectRole(req.claims!.sub, roleId));
  }),
);
