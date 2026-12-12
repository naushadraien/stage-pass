import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  const service = new PaymentsService();

  it('returns SUCCEEDED for success mode', () => {
    const result = service.processPayment({
      amountCents: 10_000,
      currency: 'USD',
      mode: 'success',
      mockUserId: 'user-us-alex',
    });
    expect(result.status).toBe('SUCCEEDED');
    if (result.status === 'SUCCEEDED') {
      expect(result.transactionId).toMatch(/^sim_pay_/);
    }
  });

  it('returns DECLINED for decline mode', () => {
    const result = service.processPayment({
      amountCents: 5_000,
      currency: 'USD',
      mode: 'decline',
      mockUserId: 'user-us-alex',
    });
    expect(result.status).toBe('DECLINED');
  });
});
