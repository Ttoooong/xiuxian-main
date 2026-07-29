import { getSmsProvider, resetSmsProvider } from '../../services/sms/index';
import { LogSmsProvider } from '../../services/sms/log_provider';
import { MockSmsProvider } from '../../services/sms/mock_provider';
import { SmsProvider } from '../../services/sms/types';

describe('SMS Providers', () => {
  describe('factory', () => {
    beforeEach(() => {
      resetSmsProvider();
    });

    it('should return LogSmsProvider by default', () => {
      delete process.env.SMS_PROVIDER;
      const provider = getSmsProvider();
      expect(provider).toBeInstanceOf(LogSmsProvider);
    });

    it('should return MockSmsProvider when SMS_PROVIDER=mock', () => {
      process.env.SMS_PROVIDER = 'mock';
      const provider = getSmsProvider();
      expect(provider).toBeInstanceOf(MockSmsProvider);
    });
  });

  describe('LogSmsProvider', () => {
    it('should not throw on send', async () => {
      const provider: SmsProvider = new LogSmsProvider();
      await expect(provider.send({
        phone: '13800138000',
        templateId: 'verification',
        templateParams: { code: '123456' },
      })).resolves.not.toThrow();
    });
  });

  describe('MockSmsProvider', () => {
    it('should store sent messages', async () => {
      const provider = new MockSmsProvider();
      await provider.send({
        phone: '13800138000',
        templateId: 'verification',
        templateParams: { code: '123456' },
      });
      const recent = MockSmsProvider.getRecentMessages();
      expect(recent.length).toBeGreaterThan(0);
      expect(recent[recent.length - 1].phone).toBe('13800138000');
    });
  });
});