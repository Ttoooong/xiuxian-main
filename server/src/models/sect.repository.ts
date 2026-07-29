import db, { withTransaction } from './database';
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
  async create(data: CreateSectData): Promise<Sect> {
    const id = uuidv4();
    const now = new Date().toISOString();

    await db.run(
      `INSERT INTO sects (id, name, description, leader_id, level, total_qi, member_count, max_members, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 0, 1, 50, ?, ?)`,
      [id, data.name, data.description || null, data.leader_id, now, now]
    );

    // 创建者自动成为宗门掌门
    await db.run(
      `INSERT INTO sect_members (id, sect_id, user_id, role, joined_at)
       VALUES (?, ?, ?, 'leader', ?)`,
      [uuidv4(), id, data.leader_id, now]
    );

    return (await this.findById(id))!;
  }

  // 根据 ID 查找宗门
  async findById(id: string): Promise<Sect | null> {
    return (await db.get('SELECT * FROM sects WHERE id = ?', [id])) as Sect | null;
  }

  // 根据名称查找宗门
  async findByName(name: string): Promise<Sect | null> {
    return (await db.get('SELECT * FROM sects WHERE name = ?', [name])) as Sect | null;
  }

  // 获取所有宗门（分页）
  async findAll(limit: number = 20, offset: number = 0): Promise<Sect[]> {
    return (await db.all(
      `SELECT * FROM sects
       ORDER BY level DESC, total_qi DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    )) as Sect[];
  }

  // 搜索宗门
  async search(keyword: string, limit: number = 20): Promise<Sect[]> {
    const escaped = keyword.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
    const pattern = `%${escaped}%`;
    return (await db.all(
      `SELECT * FROM sects
       WHERE name LIKE ? OR description LIKE ?
       ORDER BY level DESC, member_count DESC
       LIMIT ?`,
      [pattern, pattern, limit]
    )) as Sect[];
  }

  // 更新宗门
  async update(id: string, data: Partial<Sect>): Promise<Sect | null> {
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
    if (data.max_members !== undefined) {
      fields.push('max_members = ?');
      values.push(data.max_members);
    }

    if (fields.length === 0) return await this.findById(id);

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    await db.run(`UPDATE sects SET ${fields.join(', ')} WHERE id = ?`, values);

    return await this.findById(id);
  }

  // 删除宗门
  async delete(id: string): Promise<boolean> {
    const result = await db.run('DELETE FROM sects WHERE id = ?', [id]);
    return result.changes > 0;
  }

  // 获取宗门成员
  async getMembers(sectId: string): Promise<(SectMember & { username: string; nickname: string; realm_level: number })[]> {
    return (await db.all(
      `SELECT sm.*, u.username, u.nickname, uc.realm_level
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
         uc.realm_level DESC`,
      [sectId]
    )) as (SectMember & { username: string; nickname: string; realm_level: number })[];
  }

  // 获取用户所在宗门
  async getUserSect(userId: string): Promise<{ sect: Sect; member: SectMember } | null> {
    const result = (await db.get(
      `SELECT s.*, sm.id as member_id, sm.user_id, sm.role, sm.joined_at
       FROM sect_members sm
       JOIN sects s ON sm.sect_id = s.id
       WHERE sm.user_id = ?`,
      [userId]
    )) as any;
    if (!result) return null;

    const { member_id, user_id, role, joined_at, ...sectData } = result;
    return {
      sect: sectData as Sect,
      member: { id: member_id, sect_id: sectData.id, user_id, role, joined_at },
    };
  }

  // 加入宗门
  async joinSect(sectId: string, userId: string): Promise<SectMember> {
    const sect = await this.findById(sectId);
    if (!sect) throw new Error('宗门不存在');

    return await withTransaction(async (tx) => {
      // 原子更新成员数（防止并发超员）
      await tx.run(
        'UPDATE sects SET member_count = member_count + 1 WHERE id = ? AND member_count < max_members',
        [sectId]
      );

      // 重新读一次确认是否成功
      const updated = (await tx.get('SELECT member_count, max_members FROM sects WHERE id = ?', [sectId])) as { member_count: number; max_members: number } | undefined;
      if (!updated || updated.member_count > updated.max_members) {
        throw new Error('宗门人数已满');
      }

      const id = uuidv4();
      const now = new Date().toISOString();

      await tx.run(
        `INSERT INTO sect_members (id, sect_id, user_id, role, joined_at)
         VALUES (?, ?, ?, 'member', ?)`,
        [id, sectId, userId, now]
      );

      return { id, sect_id: sectId, user_id: userId, role: 'member', joined_at: now };
    });
  }

  // 退出宗门（事务内版本，供外部事务调用）
  private async leaveSectInternal(sectId: string, userId: string, tx: any): Promise<boolean> {
    const member = (await tx.get(
      'SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?',
      [sectId, userId]
    )) as SectMember | undefined;
    if (!member) throw new Error('您不是该宗门成员');
    if (member.role === 'leader') throw new Error('掌门不能退出宗门，请先转让掌门之位');

    const result = await tx.run(
      'DELETE FROM sect_members WHERE sect_id = ? AND user_id = ?',
      [sectId, userId]
    );

    if (result.changes > 0) {
      await tx.run(
        'UPDATE sects SET member_count = GREATEST(0, member_count - 1) WHERE id = ?',
        [sectId]
      );
      return true;
    }
    return false;
  }

  // 退出宗门（独立事务版本）
  async leaveSect(sectId: string, userId: string): Promise<boolean> {
    return await withTransaction(async (tx) => {
      return await this.leaveSectInternal(sectId, userId, tx);
    });
  }

  // 更新成员角色
  async updateMemberRole(sectId: string, userId: string, role: 'elder' | 'member'): Promise<boolean> {
    const result = await db.run(
      `UPDATE sect_members SET role = ? WHERE sect_id = ? AND user_id = ? AND role != 'leader'`,
      [role, sectId, userId]
    );
    return result.changes > 0;
  }

  // 转让掌门（事务内版本）
  private async transferLeadershipInternal(sectId: string, fromUserId: string, toUserId: string, tx: any): Promise<boolean> {
    if (fromUserId === toUserId) return true;
    await tx.run(`UPDATE sect_members SET role = 'member' WHERE sect_id = ? AND user_id = ?`, [sectId, fromUserId]);
    await tx.run(`UPDATE sect_members SET role = 'leader' WHERE sect_id = ? AND user_id = ?`, [sectId, toUserId]);
    await tx.run(`UPDATE sects SET leader_id = ? WHERE id = ?`, [toUserId, sectId]);
    return true;
  }

  // 转让掌门（独立事务版本）
  async transferLeadership(sectId: string, fromUserId: string, toUserId: string): Promise<boolean> {
    if (fromUserId === toUserId) return true;
    const sect = await this.findById(sectId);
    if (!sect || sect.leader_id !== fromUserId) throw new Error('无权转让');

    const newLeader = (await db.get(
      `SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?`,
      [sectId, toUserId]
    )) as SectMember | undefined;
    if (!newLeader) throw new Error('目标用户不是宗门成员');

    return await withTransaction(async (tx) => {
      return await this.transferLeadershipInternal(sectId, fromUserId, toUserId, tx);
    });
  }

  // 更新宗门总真气
  async updateTotalQi(sectId: string): Promise<void> {
    await db.run(
      `UPDATE sects SET total_qi = (
         SELECT COALESCE(SUM(uc.total_qi), 0)
         FROM sect_members sm
         JOIN user_cultivation uc ON sm.user_id = uc.user_id
         WHERE sm.sect_id = ?
       )
       WHERE id = ?`,
      [sectId, sectId]
    );
  }

  // 获取宗门排行榜
  async getLeaderboard(limit: number = 100): Promise<(Sect & { rank: number })[]> {
    const sects = (await db.all(
      `SELECT * FROM sects
       ORDER BY level DESC, total_qi DESC
       LIMIT ?`,
      [limit]
    )) as Sect[];
    return sects.map((sect, index) => ({ ...sect, rank: index + 1 }));
  }

  /** 查某用户在某宗门的成员记录（含 role） */
  async getMember(sectId: string, userId: string): Promise<SectMember | null> {
    return (await db.get(
      'SELECT * FROM sect_members WHERE sect_id = ? AND user_id = ?',
      [sectId, userId]
    )) as SectMember | null;
  }

  /** 列出门派所有成员 user_id（公告通知用） */
  async listMemberIds(sectId: string, excludeUserId?: string): Promise<string[]> {
    const sql = excludeUserId
      ? 'SELECT user_id FROM sect_members WHERE sect_id = ? AND user_id != ?'
      : 'SELECT user_id FROM sect_members WHERE sect_id = ?';
    const params = excludeUserId ? [sectId, excludeUserId] : [sectId];
    const rows = (await db.all(sql, params)) as { user_id: string }[];
    return rows.map(r => r.user_id);
  }

  /** 取宗门名（公告通知用） */
  async getName(sectId: string): Promise<string | null> {
    const row = (await db.get('SELECT name FROM sects WHERE id = ?', [sectId])) as { name: string } | undefined;
    return row?.name ?? null;
  }

  // 统计宗门数量
  async count(): Promise<number> {
    const row = (await db.get('SELECT COUNT(*) as count FROM sects')) as { count: string } | undefined;
    return parseInt(row?.count ?? '0');
  }
}

export const sectRepository = new SectRepository();