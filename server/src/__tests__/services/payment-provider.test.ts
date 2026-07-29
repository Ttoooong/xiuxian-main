import { getPaymentProvider } from '../../services/payment/index';
import { MockPaymentProvider } from '../../services/payment/mock_provider';
import { PaymentProvider } from '../../services/payment/types';

describe('Payment Providers', () => {
  beforeEach(() => {
    delete process.env.PAYMENT_PROVIDER;
  });

  describe('factory', () => {
    it('should return MockPaymentProvider by default', () => {
      const provider = getPaymentProvider();
      expect(provider).toBeInstanceOf(MockPaymentProvider);
    });

    it('should respect PAYMENT_PROVIDER env var', () => {
      process.env.PAYMENT_PROVIDER = 'mock';
      const provider = getPaymentProvider();
      expect(provider).toBeInstanceOf(MockPaymentProvider);
    });
  });

  describe('MockPaymentProvider', () => {
    let provider: PaymentProvider;

    beforeEach(() => {
      provider = new MockPaymentProvider();
    });

    it('should create order successfully', async () => {
      const result = await provider.createOrder({
        orderId: 'test-001',
        amount: 100,
        subject: 'Test VIP',
        userId: 'user-001',
      });
      expect(result.success).toBe(true);
    });

    it('should return prepayId in prepay response', async () => {
      const result = await provider.createOrder({
        orderId: 'test-002',
        amount: 100,
        subject: 'Test VIP',
        userId: 'user-001',
      });
      expect(result.payParams).toBeDefined();
    });

    it('should query order status', async () => {
      const result = await provider.queryOrder('test-001');
      expect(result.success).toBe(true);
    });

    it('should process refund', async () => {
      const result = await provider.refund({
        orderId: 'test-001',
        refundAmount: 100,
        reason: '测试退款',
      });
      expect(result.success).toBe(true);
    });

    it('should verify callback signature', async () => {
      const result = await provider.verifySignature({} as any, 'mock-signature');
      expect(result).toBe(true);
    });
  });
});