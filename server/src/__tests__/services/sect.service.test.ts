import { initTestDatabase, cleanDatabase, createTestUser } from '../helpers/database';
import db from '../../models/database';
import { sectService } from '../../services/sect.service';
import { SECT_CONFIG, SectLevel } from '../../types';

describe('SectService', () => {
  let leader: { id: string; username: string; nickname: string };
  let member1: { id: string; username: string; nickname: string };
  let member2: { id: string; username: string; nickname: string };

  beforeAll(async () => {
    await initTestDatabase();
  });

  beforeEach(async () => {
    leader = await createTestUser({ username: 'leader_user', nickname: 'Leader' });
    member1 = await createTestUser({ username: 'member1_user', nickname: 'Member1' });
    member2 = await createTestUser({ username: 'member2_user', nickname: 'Member2' });

    // Give leader enough qi to create a sect
    const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
    await db.run('UPDATE user_cultivation SET total_qi = ? WHERE user_id = ?', [requiredQi, leader.id]);
  });

  afterEach(async () => {
    await cleanDatabase();
  });

  // ===== createSect =====
  describe('createSect', () => {
    it('should create a sect with qi cost', async () => {
      const result = await sectService.createSect({
        name: 'TestSect',
        description: 'A test sect',
        leader_id: leader.id,
      });

      expect(result.sect).toBeDefined();
      expect(result.sect.name).toBe('TestSect');
      expect(result.sect.leader_id).toBe(leader.id);
      expect(result.sect.level).toBe(1);
      expect(result.sect.member_count).toBe(1);
      expect(result.message).toContain('创建成功');

      // Verify qi was deducted
      const cultivation = await db.get('SELECT total_qi FROM user_cultivation WHERE user_id = ?', [leader.id]) as { total_qi: number };
      expect(cultivation.total_qi).toBe(0); // requiredQi was deducted
    });

    it('should prevent duplicate sect name', async () => {
      await sectService.createSect({ name: 'UniqueSect', leader_id: leader.id });

      // Give another user enough qi
      const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
      await db.run('UPDATE user_cultivation SET total_qi = ? WHERE user_id = ?', [requiredQi, member1.id]);

      await expect(sectService.createSect({ name: 'UniqueSect', leader_id: member1.id })).rejects.toThrow('宗门名称已存在');
    });

    it('should prevent creating when already in a sect', async () => {
      await sectService.createSect({ name: 'FirstSect', leader_id: leader.id });

      // Leader already has a sect now, try to create another
      await expect(sectService.createSect({ name: 'SecondSect', leader_id: leader.id })).rejects.toThrow('您已加入宗门，无法创建新宗门');
    });

    it('should fail when user has insufficient qi', async () => {
      // member1 has default 0 qi
      await expect(sectService.createSect({ name: 'PoorSect', leader_id: member1.id })).rejects.toThrow('真气不足');
    });

    it('should auto-add creator as leader member', async () => {
      await sectService.createSect({ name: 'LeaderSect', leader_id: leader.id });

      const members = await db.all("SELECT * FROM sect_members WHERE user_id = ?", [leader.id]);
      expect(members.length).toBe(1);
      expect(members[0].role).toBe('leader');
    });
  });

  // ===== getSect =====
  describe('getSect', () => {
    it('should return sect details with leader name', async () => {
      const created = await sectService.createSect({ name: 'MySect', leader_id: leader.id });
      const sect = await sectService.getSect(created.sect.id);

      expect(sect.name).toBe('MySect');
      expect(sect.leader_name).toBeTruthy();
    });

    it('should throw for non-existent sect', async () => {
      await expect(sectService.getSect('nonexistent-id')).rejects.toThrow('宗门不存在');
    });
  });

  // ===== joinSect =====
  describe('joinSect', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'JoinTestSect', leader_id: leader.id });
      sectId = created.sect.id;
    });

    it('should add a member to sect', async () => {
      const result = await sectService.joinSect(sectId, member1.id);

      expect(result.member.user_id).toBe(member1.id);
      expect(result.member.role).toBe('member');
      expect(result.sect.id).toBe(sectId);
      expect(result.message).toContain('成功加入');
    });

    it('should prevent joining when already in a sect', async () => {
      await sectService.joinSect(sectId, member1.id);

      await expect(sectService.joinSect(sectId, member1.id)).rejects.toThrow('您已加入宗门，请先退出当前宗门');
    });

    it('should update member count after joining', async () => {
      await sectService.joinSect(sectId, member1.id);

      const sect = await sectService.getSect(sectId);
      expect(sect.member_count).toBe(2); // leader + member1
    });
  });

  // ===== leaveSect =====
  describe('leaveSect', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'LeaveTestSect', leader_id: leader.id });
      sectId = created.sect.id;
    });

    it('should remove a member from sect', async () => {
      await sectService.joinSect(sectId, member1.id);

      const result = await sectService.leaveSect(member1.id);

      expect(result.success).toBe(true);
      expect(result.message).toContain('已退出宗门');
    });

    it('should throw when not in any sect', async () => {
      await expect(sectService.leaveSect(member2.id)).rejects.toThrow('您没有加入任何宗门');
    });

    it('should throw when leader tries to leave', async () => {
      await expect(sectService.leaveSect(leader.id)).rejects.toThrow('掌门不能退出宗门，请先转让掌门之位');
    });
  });

  // ===== setElder =====
  describe('setElder', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'ElderTestSect', leader_id: leader.id });
      sectId = created.sect.id;
      await sectService.joinSect(sectId, member1.id);
    });

    it('should allow leader to set elder', async () => {
      const result = await sectService.setElder(sectId, member1.id, leader.id);

      expect(result.success).toBe(true);
      expect(result.message).toContain('长老');

      // Verify role in DB
      const member = await db.get('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?', [sectId, member1.id]);
      expect(member.role).toBe('elder');
    });

    it('should reject non-leader setting elder', async () => {
      await expect(sectService.setElder(sectId, member1.id, member1.id)).rejects.toThrow('只有掌门可以设置长老');
    });

    it('should throw for non-existent sect', async () => {
      await expect(sectService.setElder('nonexistent-id', member1.id, leader.id)).rejects.toThrow('宗门不存在');
    });
  });

  // ===== removeElder =====
  describe('removeElder', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'RemoveElderTestSect', leader_id: leader.id });
      sectId = created.sect.id;
      await sectService.joinSect(sectId, member1.id);
      await sectService.setElder(sectId, member1.id, leader.id);
    });

    it('should allow leader to remove elder', async () => {
      const result = await sectService.removeElder(sectId, member1.id, leader.id);

      expect(result.success).toBe(true);
      expect(result.message).toContain('已移除');

      const member = await db.get('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?', [sectId, member1.id]);
      expect(member.role).toBe('member');
    });

    it('should reject non-leader removing elder', async () => {
      await expect(sectService.removeElder(sectId, member1.id, member1.id)).rejects.toThrow('只有掌门可以移除长老');
    });
  });

  // ===== transferLeadership =====
  describe('transferLeadership', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'TransferTestSect', leader_id: leader.id });
      sectId = created.sect.id;
      await sectService.joinSect(sectId, member1.id);
    });

    it('should transfer leadership to a valid member', async () => {
      const result = await sectService.transferLeadership(sectId, member1.id, leader.id);

      expect(result.success).toBe(true);
      expect(result.message).toContain('转让');

      // Verify new leader
      const sect = await db.get('SELECT leader_id FROM sects WHERE id = ?', [sectId]);
      expect(sect.leader_id).toBe(member1.id);

      // Verify roles
      const oldLeaderMember = await db.get('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?', [sectId, leader.id]);
      expect(oldLeaderMember.role).toBe('member');

      const newLeaderMember = await db.get('SELECT role FROM sect_members WHERE sect_id = ? AND user_id = ?', [sectId, member1.id]);
      expect(newLeaderMember.role).toBe('leader');
    });

    it('should reject non-member target', async () => {
      await expect(sectService.transferLeadership(sectId, member2.id, leader.id)).rejects.toThrow('目标用户不是宗门成员');
    });

    it('should reject non-leader trying to transfer', async () => {
      await expect(sectService.transferLeadership(sectId, member1.id, member1.id)).rejects.toThrow('只有掌门可以转让宗门');
    });

    it('should throw for non-existent sect', async () => {
      await expect(sectService.transferLeadership('nonexistent-id', member1.id, leader.id)).rejects.toThrow('宗门不存在');
    });
  });

  // ===== getSectMembers =====
  describe('getSectMembers', () => {
    let sectId: string;

    beforeEach(async () => {
      const created = await sectService.createSect({ name: 'MembersTestSect', leader_id: leader.id });
      sectId = created.sect.id;
      await sectService.joinSect(sectId, member1.id);
      await sectService.joinSect(sectId, member2.id);
    });

    it('should return member list with realm info', async () => {
      const members = await sectService.getSectMembers(sectId);

      expect(members.length).toBe(3); // leader + member1 + member2
      members.forEach(m => {
        expect(m).toHaveProperty('username');
        expect(m).toHaveProperty('nickname');
        expect(m).toHaveProperty('realm_level');
        expect(m).toHaveProperty('realm_name');
        expect(m.realm_name).toBeTruthy();
      });
    });

    it('should order leader first', async () => {
      const members = await sectService.getSectMembers(sectId);

      expect(members[0].role).toBe('leader');
      expect(members[0].user_id).toBe(leader.id);
    });

    it('should throw for non-existent sect', async () => {
      await expect(sectService.getSectMembers('nonexistent-id')).rejects.toThrow('宗门不存在');
    });
  });

  // ===== getUserSect =====
  describe('getUserSect', () => {
    it('should return null when user has no sect', async () => {
      const result = await sectService.getUserSect(member1.id);
      expect(result).toBeNull();
    });

    it('should return sect info when user has a sect', async () => {
      await sectService.createSect({ name: 'UserSectTest', leader_id: leader.id });

      const result = await sectService.getUserSect(leader.id);

      expect(result).not.toBeNull();
      expect(result!.sect.name).toBe('UserSectTest');
      expect(result!.member.role).toBe('leader');
      expect(result!.member.realm_name).toBeTruthy();
    });
  });

  // ===== dismissSect =====
  describe('dismissSect', () => {
    it('should dismiss sect when leader requests', async () => {
      const created = await sectService.createSect({ name: 'DismissTestSect', leader_id: leader.id });
      await sectService.joinSect(created.sect.id, member1.id);

      const result = await sectService.dismissSect(created.sect.id, leader.id);

      expect(result.success).toBe(true);
      expect(result.message).toContain('已解散');

      // Verify sect is deleted
      const sect = await db.get('SELECT * FROM sects WHERE id = ?', [created.sect.id]);
      expect(sect).toBeNull();
    });

    it('should reject non-leader dismissing sect', async () => {
      const created = await sectService.createSect({ name: 'DismissTestSect2', leader_id: leader.id });

      await expect(sectService.dismissSect(created.sect.id, member1.id)).rejects.toThrow('只有掌门可以解散宗门');
    });
  });

  // ===== getSectList =====
  describe('getSectList', () => {
    it('should return sects with pagination', async () => {
      await sectService.createSect({ name: 'ListSect1', leader_id: leader.id });
      // Need a different user for second sect
      const requiredQi = SECT_CONFIG[SectLevel.LEVEL_1].requiredQi;
      await db.run('UPDATE user_cultivation SET total_qi = ? WHERE user_id = ?', [requiredQi, member1.id]);
      await sectService.createSect({ name: 'ListSect2', leader_id: member1.id });

      const result = await sectService.getSectList(10, 0);

      expect(result.sects.length).toBe(2);
      expect(result.total).toBe(2);
    });

    it('should handle pagination correctly', async () => {
      await sectService.createSect({ name: 'PageSect1', leader_id: leader.id });

      const result = await sectService.getSectList(10, 0);
      expect(result.sects.length).toBe(1);
      expect(result.total).toBe(1);
    });
  });

  // ===== searchSects =====
  describe('searchSects', () => {
    it('should search sects by keyword', async () => {
      await sectService.createSect({ name: 'DragonGate', leader_id: leader.id });

      const results = await sectService.searchSects('Dragon');
      expect(results.length).toBe(1);
      expect(results[0].name).toBe('DragonGate');
    });

    it('should return empty for no matches', async () => {
      await sectService.createSect({ name: 'PhoenixHall', leader_id: leader.id });

      const results = await sectService.searchSects('Dragon');
      expect(results.length).toBe(0);
    });
  });
});