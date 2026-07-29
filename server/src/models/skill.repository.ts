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
  async findAll(): Promise<Skill[]> {
    return (await db.all('SELECT * FROM skills ORDER BY required_realm ASC, price ASC')) as Skill[];
  }

  // 根据 ID 获取功法
  async findById(id: string): Promise<Skill | null> {
    return (await db.get('SELECT * FROM skills WHERE id = ?', [id])) as Skill | null;
  }

  // 获取用户已学功法
  async getUserSkills(userId: string): Promise<(UserSkill & Skill)[]> {
    return (await db.all(
      `SELECT us.*, s.name, s.description, s.type, s.effect_type, s.effect_value, s.required_realm, s.price, s.is_vip_only
       FROM user_skills us
       JOIN skills s ON us.skill_id = s.id
       WHERE us.user_id = ?
       ORDER BY us.level DESC, s.required_realm ASC`,
      [userId]
    )) as (UserSkill & Skill)[];
  }

  // 检查用户是否已学某功法
  async hasSkill(userId: string, skillId: string): Promise<boolean> {
    const result = await db.get('SELECT id FROM user_skills WHERE user_id = ? AND skill_id = ?', [userId, skillId]);
    return !!result;
  }

  // 学习功法
  async learnSkill(userId: string, skillId: string): Promise<UserSkill> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO user_skills (id, user_id, skill_id, level, acquired_at)
       VALUES (?, ?, ?, 1, ?)`,
      [id, userId, skillId, now]
    );

    return { id, user_id: userId, skill_id: skillId, level: 1, acquired_at: now };
  }

  // 升级功法
  async upgradeSkill(userId: string, skillId: string): Promise<UserSkill | null> {
    const result = await db.run(
      `UPDATE user_skills SET level = level + 1
       WHERE user_id = ? AND skill_id = ?`,
      [userId, skillId]
    );

    if (result.changes === 0) return null;

    return (await db.get(
      'SELECT * FROM user_skills WHERE user_id = ? AND skill_id = ?',
      [userId, skillId]
    )) as UserSkill;
  }

  // 获取用户功法等级
  async getSkillLevel(userId: string, skillId: string): Promise<number> {
    const result = (await db.get(
      'SELECT level FROM user_skills WHERE user_id = ? AND skill_id = ?',
      [userId, skillId]
    )) as { level: number } | undefined;
    return result?.level || 0;
  }

  // 计算用户某类型真气加成（精确匹配，不含 'all' 类型）
  async getQiBonus(userId: string, effectType: string): Promise<number> {
    const result = (await db.get(
      `SELECT COALESCE(SUM(us.level * s.effect_value), 0) as total_bonus
       FROM user_skills us
       JOIN skills s ON us.skill_id = s.id
       WHERE us.user_id = ? AND s.type = 'qi_bonus'
         AND s.effect_type = ?`,
      [userId, effectType]
    )) as { total_bonus: number | string } | undefined;
    const v = result?.total_bonus;
    if (v === null || v === undefined) return 0;
    return typeof v === 'string' ? parseFloat(v) : v;
  }

  // 获取用户所有真气加成
  async getAllQiBonuses(userId: string): Promise<Record<string, number>> {
    const skills = await this.getUserSkills(userId);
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
  async getSkillBonus(userId: string, skillType: string): Promise<number> {
    const result = (await db.get(
      `SELECT COALESCE(SUM(s.effect_value * us.level), 0) as total_bonus
       FROM user_skills us
       JOIN skills s ON us.skill_id = s.id
       WHERE us.user_id = ? AND s.effect_type = ?`,
      [userId, skillType]
    )) as { total_bonus: number | string } | undefined;
    const v = result?.total_bonus;
    if (v === null || v === undefined) return 0;
    return typeof v === 'string' ? parseFloat(v) : v;
  }
}

export const skillRepository = new SkillRepository();