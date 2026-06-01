import db from './database';
import { v4 as uuidv4 } from 'uuid';
import { SectLevel } from '../types';

export interface Sect {
  id: string;
  name: string;
  description: string | null;
  leader_id: string | null;
  level: number;
  total_qi: number;
  member_count: number;
  max_members: number;
  created_at: string;
  updated_at: string;
}

export interface SectMember {
  id: string;
  sect_id: string;
  user_id: string;
  role: 'leader' | 'elder' | 'member';
  joined_at: string;
}

export interface CreateSectData {
  name: string;
  description?: string;
  leader_id: string;
}

export class SectRepository {
  // 创建宗门
  create(data: CreateSectData): Sect {
    const id = uuidv4();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO sects (id, name, description, leader_id, level, total_qi, member_count, max_members, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, 0, 1, 50, ?, ?)
    `);
    
    stmt.run(id, data.name, data.description || null, data.leader_id, now, now);

    // 创建者自动成为宗门掌门
    const memberStmt = db.prepare(`
      INSERT INTO sect_members (id, sect_id, user_id, role, joined_at)
      VALUES (?, ?, ?, 'leader', ?)
    `);
    memberStmt.run(uuidv4(), id, data.leader_id, now);

    return this.findById(id)!;
  }

  // 根据 ID 查找宗门
  findById(id: string): Sect | null {
    const stmt = db.prepare('SELECT * FROM sects WHERE id = ?');
    return stmt.get(id) as Sect | null;
  }

  // 根据名称查找宗门
  findByName(name: string): Sect | null {
    const stmt = db.prepare('SELECT * FROM sects WHERE name = ?');
    return stmt.get(name) as Sect | null;
  }

  // 获取所有宗门（分页）
  findAll(limit: number = 20, offset: number = 0): Sect[] {
    const stmt = db.prepare(`
      SELECT * FROM sects 
      ORDER BY level DESC, total_qi DESC 
      LIMIT ? OFFSET ?
    `);
    return stmt.all(limit, offset) as Sect[];
  }

  // 搜索宗门
  search(keyword: string, limit: number = 20): Sect[] {
    const stmt = db.prepare(`
      SELECT * FROM sects 
      WHERE name LIKE ? OR description LIKE ?
      ORDER BY level DESC, member_count DESC
      LIMIT ?
    `);
    const pattern = `%${keyword}%`;
    return stmt.all(pattern, pattern, limit) as Sect[];
  }

  // 更新宗门
  update(id: string, data: Partial<Sect>): Sect | null {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      fields.push('name = ?');
      values.push(data.name);
    }
    if (data.description !== undefined) {
      fields.push('description = ?');
      values.push(data.description);
    }
    if (data.level !== undefined) {
      fields.push('level = ?');
      values.push(data.level);
    }
    if (data.total_qi !== undefined) {
      fields.push('total_qi = ?');
      values.push(data.total_qi);
    }
    if (data.member_count !== undefined) {
      fields.push('member_count = ?');
      values.push(data.member_count);
    }

    if (fields.length === 0) return this.findById(id);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`UPDATE sects SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return this.findById(id);
  }

  // 删除宗门
  delete(id: string): boolean {
    const stmt = db.prepare('DELETE FROM sects WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  // 获取宗门成员
  getMembers(sectId: string): (SectMember & { username: string; nickname: string; realm_level: number })[] {
    const stmt = db.prepare(`
      SELECT sm.*, u.username, u.nickname, uc.realm_level
      FROM sect_members sm
      JOIN users u ON sm.user_id = u.id
      JOIN user_cultivation uc ON sm.user_id = uc.user_id
      WHERE sm.sect_id = ?
      ORDER BY 
        CASE sm.role 
          WHEN 'leader' THEN 1 
          WHEN 'elder' THEN 2 
          ELSE 3 
        END,
        uc.realm_level DESC
    `);
    return stmt.all(sectId) as (SectMember & { username: string; nickname: string; realm_level: number })[];
  }

  // 获取用户所在宗门
  getUserSect(userId: string): { sect: Sect; member: SectMember } | null {
    const stmt = db.prepare(`
      SELECT s.*, sm.id as member_id, sm.user_id, sm.role, sm.joined_at
      FROM sect_members sm
      JOIN sects s ON sm.sect_id = s.id
      WHERE sm.user_id = ?
    `);
    const result = stmt.get(userId) as any;
    if (!result) return null;

    const { member_id, user_id, role, joined_at, ...sectData } = result;
    return {
      sect: sectData as Sect,
      member: { id: member_id, sect_id: sectData.id, user_id, role, joined_at },
    };
  }

  // 加入宗门
  joinSect(sectId: string, userId: string): SectMember {
    const sect = this.findById(sectId);
    if (!sect) throw new Error('宗门不存在');
    if (sect.member_count >= sect.max_members) throw new Error('宗门人数已满');

    const id = uuidv4();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO sect_members (id, sect_id, user_id, role, joined_at)
      VALUES (?, ?, ?, 'member', ?)
    `);
    stmt.run(id, sectId, userId, now);

    // 更新宗门成员数
    this.update(sectId, { member_count: sect.member_count + 1 });

    return { id, sect_id: sectId, user_id: userId, role: 'member', joined_at: now };
  }

  // 退出宗门
  leaveSect(sectId: string, userId: string): boolean {
    const memberStmt = db.prepare(`
      SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?
    `);
    const member = memberStmt.get(sectId, userId) as SectMember | undefined;
    if (!member) throw new Error('您不是该宗门成员');
    if (member.role === 'leader') throw new Error('掌门不能退出宗门，请先转让掌门之位');

    const stmt = db.prepare('DELETE FROM sect_members WHERE sect_id = ? AND user_id = ?');
    const result = stmt.run(sectId, userId);

    if (result.changes > 0) {
      const sect = this.findById(sectId);
      if (sect && sect.member_count > 0) {
        this.update(sectId, { member_count: sect.member_count - 1 });
      }
      return true;
    }
    return false;
  }

  // 更新成员角色
  updateMemberRole(sectId: string, userId: string, role: 'elder' | 'member'): boolean {
    const stmt = db.prepare(`
      UPDATE sect_members SET role = ? WHERE sect_id = ? AND user_id = ? AND role != 'leader'
    `);
    const result = stmt.run(role, sectId, userId);
    return result.changes > 0;
  }

  // 转让掌门
  transferLeadership(sectId: string, fromUserId: string, toUserId: string): boolean {
    const sect = this.findById(sectId);
    if (!sect || sect.leader_id !== fromUserId) throw new Error('无权转让');

    // 检查新掌门是否是宗门成员
    const memberStmt = db.prepare(`
      SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?
    `);
    const newLeader = memberStmt.get(sectId, toUserId) as SectMember | undefined;
    if (!newLeader) throw new Error('目标用户不是宗门成员');

    // 更新成员角色
    db.prepare(`UPDATE sect_members SET role = 'member' WHERE sect_id = ? AND user_id = ?`).run(sectId, fromUserId);
    db.prepare(`UPDATE sect_members SET role = 'leader' WHERE sect_id = ? AND user_id = ?`).run(sectId, toUserId);
    db.prepare(`UPDATE sects SET leader_id = ? WHERE id = ?`).run(toUserId, sectId);

    return true;
  }

  // 更新宗门总真气
  updateTotalQi(sectId: string): void {
    const stmt = db.prepare(`
      UPDATE sects SET total_qi = (
        SELECT COALESCE(SUM(uc.total_qi), 0)
        FROM sect_members sm
        JOIN user_cultivation uc ON sm.user_id = uc.user_id
        WHERE sm.sect_id = ?
      )
      WHERE id = ?
    `);
    stmt.run(sectId, sectId);
  }

  // 获取宗门排行榜
  getLeaderboard(limit: number = 100): (Sect & { rank: number })[] {
    const stmt = db.prepare(`
      SELECT * FROM sects 
      ORDER BY level DESC, total_qi DESC 
      LIMIT ?
    `);
    const sects = stmt.all(limit) as Sect[];
    return sects.map((sect, index) => ({ ...sect, rank: index + 1 }));
  }

  // 统计宗门数量
  count(): number {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM sects');
    return (stmt.get() as { count: number }).count;
  }
}

export const sectRepository = new SectRepository();
