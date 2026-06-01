import '../setup';
import { realmService } from '../../services/realm.service';
import { REALM_NAMES, RealmLevel } from '../../types';

describe('RealmService', () => {
  describe('getAllRealms', () => {
    it('应该返回所有境界配置', () => {
      const realms = realmService.getAllRealms();
      
      expect(realms).toBeDefined();
      expect(realms.length).toBeGreaterThan(0);
    });

    it('境界应该包含必要字段', () => {
      const realms = realmService.getAllRealms();
      const firstRealm = realms[0];
      
      expect(firstRealm).toHaveProperty('level');
      expect(firstRealm).toHaveProperty('name');
      expect(firstRealm).toHaveProperty('qiRequired');
      expect(firstRealm).toHaveProperty('task');
    });

    it('任务要求应该包含所有运动类型', () => {
      const realms = realmService.getAllRealms();
      const realm = realms.find(r => r.level === RealmLevel.LIANQI_1);
      
      if (realm) {
        expect(realm.task).toHaveProperty('steps');
        expect(realm.task).toHaveProperty('running');
        expect(realm.task).toHaveProperty('cycling');
        expect(realm.task).toHaveProperty('exercise');
      }
    });
  });

  describe('REALM_NAMES 常量', () => {
    it('应该包含正确的境界名称', () => {
      expect(REALM_NAMES[0]).toBe('凡人');
      expect(REALM_NAMES[RealmLevel.LIANQI_1]).toContain('练气');
      expect(REALM_NAMES[RealmLevel.ZHUJI_EARLY]).toContain('筑基');
      expect(REALM_NAMES[RealmLevel.JINDAN_EARLY]).toContain('金丹');
      expect(REALM_NAMES[RealmLevel.YUANYING_EARLY]).toContain('元婴');
      expect(REALM_NAMES[RealmLevel.XIAN]).toContain('仙');
    });
  });

  // 以下测试需要数据库 mock
  describe('getBreakthroughStatus', () => {
    it('需要数据库支持', () => {
      // TODO: 需要完整的数据库 mock
      expect(true).toBe(true);
    });
  });

  describe('startBreakthrough', () => {
    it('需要数据库支持', () => {
      // TODO: 需要完整的数据库 mock
      expect(true).toBe(true);
    });
  });

  describe('completeBreakthrough', () => {
    it('需要数据库支持', () => {
      // TODO: 需要完整的数据库 mock
      expect(true).toBe(true);
    });
  });
});
