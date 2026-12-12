import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { MockPaymentMode } from '@repo/contracts';

export interface SimulatedPaymentInput {
  amountCents: number;
  currency: 'USD';
  mode: MockPaymentMode;
  mockUserId: string;
}

export type SimulatedPaymentResult =
  | {
      status: 'SUCCEEDED';
      transactionId: string;
    }
  | {
      status: 'DECLINED';
      reason: string;
    };

@Injectable()
export class PaymentsService {
  /**
   * Deterministic in-process payment simulator.
   * No real payment gateway or card data is ever used or persisted.
   */
  processPayment(input: SimulatedPaymentInput): SimulatedPaymentResult {
    if (input.mode === 'decline') {
      return {
        status: 'DECLINED',
        reason: 'Simulated payment was declined by the mock payment processor.',
      };
    }

    return {
      status: 'SUCCEEDED',
      transactionId: `sim_pay_${randomUUID()}`,
    };
  }
}
