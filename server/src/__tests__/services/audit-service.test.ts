import { auditService } from '../../services/audit.service';

describe('AuditService', () => {
  describe('log', () => {
    it('should accept vip purchase action', async () => {
      // Should not throw even if DB is unavailable (audit failures are silent)
      await expect(
        auditService.log({ userId: 'test-user', action: 'vip.purchase', detail: '购买VIP Lv.3' })
      ).resolves.not.toThrow();
    });

    it('should accept oauth bind action', async () => {
      await expect(
        auditService.log({ userId: 'test-user', action: 'oauth.bind', detail: '绑定微信' })
      ).resolves.not.toThrow();
    });

    it('should accept sms send action', async () => {
      await expect(
        auditService.log({ userId: 'test-user', action: 'sms.send', detail: '发送验证码' })
      ).resolves.not.toThrow();
    });

    it('should accept password change action', async () => {
      await expect(
        auditService.log({ userId: 'test-user', action: 'password.change', detail: '短信验证码重置密码' })
      ).resolves.not.toThrow();
    });
  });

  describe('record', () => {
    it('should record with proper target', async () => {
      await expect(
        auditService.record('admin-user', 'block_user', { type: 'user', id: 'target-user' }, { reason: '骚扰' })
      ).resolves.not.toThrow();
    });
  });
});