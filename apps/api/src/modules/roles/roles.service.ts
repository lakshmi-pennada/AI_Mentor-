import type { Level } from "@ai-mentor/shared";
import type { QueryResultRow } from "pg";
import { ensureCatalog, roleSkills } from "../../db/catalog";
import { query } from "../../db/pool";
import { badRequest } from "../../errors";
import { rankRoles, type VerifiedLevels } from "./fit";

interface RoleRow extends QueryResultRow {
  role_id: string;
  role_name: string;
  description: string;
}

interface DeclaredRow extends QueryResultRow {
  skill_key: string;
  declared_level: Level | null;
}

/** Fit uses self-rated levels before quizzes and verified levels after them (FR-B12, FR-B16). */
export async function suggestRoles(userId: string) {
  await ensureCatalog();
  const [roles, claims] = await Promise.all([
    query<RoleRow>("SELECT role_id, role_name, description FROM roles ORDER BY role_name"),
    query<DeclaredRow>(
      `SELECT s.skill_key, ss.declared_level
         FROM student_skills ss JOIN skills s ON s.skill_id = ss.skill_id
        WHERE ss.student_id = $1`,
      [userId],
    ),
  ]);

  const levels: VerifiedLevels = Object.fromEntries(
    claims.map((row) => [row.skill_key, row.declared_level]),
  );
  const ranked = rankRoles(
    levels,
    await Promise.all(roles.map(async (role) => ({
      role: { roleId: role.role_id, roleName: role.role_name, description: role.description },
      skills: await roleSkills(role.role_id),
    }))),
  );

  return {
    suggestions: ranked.map((suggestion, index) => ({
      ...suggestion,
      bestFit: index === 0,
      fitPercent: Number.isFinite(suggestion.fitPercent) ? suggestion.fitPercent : 0,
    })),
  };
}

export async function selectRole(userId: string, roleId: string) {
  await ensureCatalog();
  const roles = await query<RoleRow>("SELECT role_id, role_name FROM roles WHERE role_id = $1", [roleId]);
  const role = roles[0];
  if (!role) throw badRequest("That role does not exist", [{ field: "roleId" }]);

  await query(
    `INSERT INTO student_profile (user_id, qualification, study_year, target_role)
     VALUES ($1, '', 1, $2)
     ON CONFLICT (user_id) DO UPDATE SET target_role = EXCLUDED.target_role`,
    [userId, role.role_name],
  );
  return { roleId: role.role_id, roleName: role.role_name };
}
