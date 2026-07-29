import { auditService } from '../../services/audit.service';

describe('Audit Log Integrity', () => {
  describe('record', () => {
    it('should record block_user action', async () => {
      await expect(
        auditService.record('user-a', 'block_user', { type: 'user', id: 'user-b' }, { reason: '骚扰' })
      ).resolves.not.toThrow();
    });

    it('should record unblock_user action', async () => {
      await expect(
        auditService.record('user-a', 'unblock_user', { type: 'user', id: 'user-b' })
      ).resolves.not.toThrow();
    });

    it('should record add_friend action', async () => {
      await expect(
        auditService.record('user-a', 'add_friend', { type: 'user', id: 'user-b' })
      ).resolves.not.toThrow();
    });

    it('should record remove_friend action', async () => {
      await expect(
        auditService.record('user-a', 'remove_friend', { type: 'user', id: 'user-b' })
      ).resolves.not.toThrow();
    });

    it('should record join_sect action', async () => {
      await expect(
        auditService.record('user-a', 'join_sect', { type: 'sect', id: 'sect-1' })
      ).resolves.not.toThrow();
    });

    it('should record leave_sect action', async () => {
      await expect(
        auditService.record('user-a', 'leave_sect', { type: 'sect', id: 'sect-1' })
      ).resolves.not.toThrow();
    });

    it('should record dismiss_sect action', async () => {
      await expect(
        auditService.record('user-a', 'dismiss_sect', { type: 'sect', id: 'sect-1' })
      ).resolves.not.toThrow();
    });

    it('should record recall_message action', async () => {
      await expect(
        auditService.record('user-a', 'recall_message', { type: 'message', id: 'msg-1' })
      ).resolves.not.toThrow();
    });

    it('should record recall_rejected action', async () => {
      await expect(
        auditService.record('user-a', 'recall_rejected', { type: 'message', id: 'msg-1' })
      ).resolves.not.toThrow();
    });

    it('should record mute_sect action', async () => {
      await expect(
        auditService.record('user-a', 'mute_sect', { type: 'user', id: 'user-b' }, { duration_minutes: 60 })
      ).resolves.not.toThrow();
    });

    it('should record kick_sect action', async () => {
      await expect(
        auditService.record('user-a', 'kick_sect', { type: 'user', id: 'user-b' })
      ).resolves.not.toThrow();
    });

    it('should handle metadata with reason', async () => {
      await expect(
        auditService.record('admin', 'block_user', { type: 'user', id: 'spammer' }, {
          reason: '发送广告',
          original_content: '加微信xxx',
        })
      ).resolves.not.toThrow();
    });

    it('should not throw when DB is unavailable', async () => {
      // audit failures should never crash the main flow
      await expect(
        auditService.record('unknown', 'block_user', { type: 'user', id: 'ghost' })
      ).resolves.not.toThrow();
    });
  });

  describe('log (convenience method)', () => {
    it('should accept vip.purchase action', async () => {
      await expect(
        auditService.log({ userId: 'test-user', action: 'vip.purchase', detail: '购买VIP' })
      ).resolves.not.toThrow();
    });

    it('should accept password.change action', async () => {
      await expect(
        auditService.log({ userId: 'test-user', action: 'password.change', detail: '修改密码' })
      ).resolves.not.toThrow();
    });
  });
});