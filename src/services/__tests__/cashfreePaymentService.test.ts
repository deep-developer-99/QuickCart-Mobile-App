jest.mock('react-native-cashfree-pg-sdk', () => ({
  CFErrorResponse: class MockCFErrorResponse {
    private readonly fields: { code?: string; type?: string };

    constructor(fields: { code?: string; type?: string }) {
      this.fields = fields;
    }

    getCode() {
      return this.fields.code ?? '';
    }

    getType() {
      return this.fields.type ?? '';
    }
  },
  CFPaymentGatewayService: {
    doWebPayment: jest.fn(),
    removeCallback: jest.fn(),
    setCallback: jest.fn(),
  },
}));

jest.mock('cashfree-pg-api-contract', () => ({
  CFEnvironment: { PRODUCTION: 'PRODUCTION', SANDBOX: 'SANDBOX' },
  CFSession: jest.fn(),
}));

jest.mock('../../config/mobileRuntime', () => ({
  stagingExternalIntegrationsDisabled: false,
}));

import {
  CFErrorResponse,
  CFPaymentGatewayService,
} from 'react-native-cashfree-pg-sdk';
import { startCashfreeTransaction } from '../cashfreePaymentService';

const session = {
  paymentId: 'payment-id',
  orderId: 'order-id',
  paymentSessionId: 'session-id',
  amount: 125,
  currency: 'INR' as const,
  environment: 'SANDBOX' as const,
};

describe('startCashfreeTransaction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves when Cashfree reports that checkout returned with an error', async () => {
    const result = startCashfreeTransaction(session);
    const callback = jest.mocked(CFPaymentGatewayService.setCallback).mock
      .calls[0][0];

    callback.onError(
      new CFErrorResponse({
        code: 'payment_failed',
        type: 'request_failed',
      }),
      session.orderId,
    );

    await expect(result).resolves.toEqual({
      type: 'error',
      orderId: session.orderId,
      errorCode: 'payment_failed',
      errorType: 'request_failed',
    });
    expect(CFPaymentGatewayService.removeCallback).toHaveBeenCalledTimes(1);
  });

  it('resolves when Cashfree reports verification and removes its callback', async () => {
    const result = startCashfreeTransaction(session);
    const callback = jest.mocked(CFPaymentGatewayService.setCallback).mock
      .calls[0][0];

    callback.onVerify(session.orderId);

    await expect(result).resolves.toEqual({
      type: 'verify',
      orderId: session.orderId,
    });
    expect(CFPaymentGatewayService.removeCallback).toHaveBeenCalledTimes(1);
  });
});
