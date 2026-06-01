import db from './database';
import { v4 as uuidv4 } from 'uuid';

export interface Skill {
  id: string;
  name: string;
  description: string | null;
  type: 'qi_bonus' | 'limit_bonus' | 'special';
  effect_type: string; // steps, running, cycling, exercise, all, sleep, seclusion
  effect_value: number;
  required_realm: number;
  price: number;
  is_vip_only: number;
  created_at: string;
}

export interface UserSkill {
  id: string;
  user_id: string;
  skill_id: string;
  level: number;
  acquired_at: string;
}

export class SkillRepository {
  // 获取所有功法
  findAll(): Skill[] {
    const stmt = db.prepare('SELECT * FROM skills ORDER BY required_realm ASC, price ASC');
    return stmt.all() as Skill[];
  }

  // 根据 ID 获取功法
  findById(id: string): Skill | null {
    const stmt = db.prepare('SELECT * FROM skills WHERE id = ?');
    return stmt.get(id) as Skill | null;
  }

  // 获取用户已学功法
  getUserSkills(userId: string): (UserSkill & Skill)[] {
    const stmt = db.prepare(`
      SELECT us.*, s.name, s.description, s.type, s.effect_type, s.effect_value, s.required_realm, s.price, s.is_vip_only
      FROM user_skills us
      JOIN skills s ON us.skill_id = s.id
      WHERE us.user_id = ?
      ORDER BY us.level DESC, s.required_realm ASC
    `);
    return stmt.all(userId) as (UserSkill & Skill)[];
  }

  // 检查用户是否已学某功法
  hasSkill(userId: string, skillId: string): boolean {
    const stmt = db.prepare('SELECT id FROM user_skills WHERE user_id = ? AND skill_id = ?');
    return !!stmt.get(userId, skillId);
  }

  // 学习功法
  learnSkill(userId: string, skillId: string): UserSkill {
    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO user_skills (id, user_id, skill_id, level, acquired_at)
      VALUES (?, ?, ?, 1, ?)
    `);
    stmt.run(id, userId, skillId, now);

    return { id, user_id: userId, skill_id: skillId, level: 1, acquired_at: now };
  }

  // 升级功法
  upgradeSkill(userId: string, skillId: string): UserSkill | null {
    const stmt = db.prepare(`
      UPDATE user_skills SET level = level + 1 
      WHERE user_id = ? AND skill_id = ?
    `);
    const result = stmt.run(userId, skillId);

    if (result.changes === 0) return null;

    const skillStmt = db.prepare('SELECT * FROM user_skills WHERE user_id = ? AND skill_id = ?');
    return skillStmt.get(userId, skillId) as UserSkill;
  }

  // 获取用户功法等级
  getSkillLevel(userId: string, skillId: string): number {
    const stmt = db.prepare('SELECT level FROM user_skills WHERE user_id = ? AND skill_id = ?');
    const result = stmt.get(userId, skillId) as { level: number } | undefined;
    return result?.level || 0;
  }

  // 计算用户某类型真气加成
  getQiBonus(userId: string, effectType: string): number {
    const stmt = db.prepare(`
      SELECT SUM(us.level * s.effect_value) as total_bonus
      FROM user_skills us
      JOIN skills s ON us.skill_id = s.id
      WHERE us.user_id = ? AND s.type = 'qi_bonus' 
        AND (s.effect_type = ? OR s.effect_type = 'all')
    `);
    const result = stmt.get(userId, effectType) as { total_bonus: number | null };
    return result.total_bonus || 0;
  }

  // 获取用户所有真气加成
  getAllQiBonuses(userId: string): Record<string, number> {
    const skills = this.getUserSkills(userId);
    const bonuses: Record<string, number> = {};

    for (const skill of skills) {
      if (skill.type === 'qi_bonus') {
        const effect = skill.effect_value * skill.level;
        if (skill.effect_type === 'all') {
          for (const type of ['steps', 'running', 'cycling', 'exercise', 'calories', 'sleep']) {
            bonuses[type] = (bonuses[type] || 0) + effect;
          }
        } else {
          bonuses[skill.effect_type] = (bonuses[skill.effect_type] || 0) + effect;
        }
      }
    }

    return bonuses;
  }

  // 获取技能加成百分比（用于冥想等场景）
  getSkillBonus(userId: string, skillType: string): number {
    const stmt = db.prepare(`
      SELECT SUM(s.effect_value * us.level) as total_bonus
      FROM user_skills us
      JOIN skills s ON us.skill_id = s.id
      WHERE us.user_id = ? AND s.effect_type = ?
    `);
    const result = stmt.get(userId, skillType) as { total_bonus: number | null };
    return (result.total_bonus || 0) / 100;
  }
}

export const skillRepository = new SkillRepository();
