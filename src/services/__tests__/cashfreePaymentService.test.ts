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
import {
  isCashfreeCancellationForOrder,
  startCashfreeTransaction,
} from '../cashfreePaymentService';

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
    expect(CFPaymentGatewayService.removeCallback).toHaveBeenCalledTimes(2);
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
    expect(CFPaymentGatewayService.removeCallback).toHaveBeenCalledTimes(2);
  });

  it('handles duplicate SDK callbacks only once', async () => {
    const result = startCashfreeTransaction(session);
    const callback = jest.mocked(CFPaymentGatewayService.setCallback).mock
      .calls[0][0];

    callback.onError(
      new CFErrorResponse({ code: 'user_dropped', type: 'user_cancelled' }),
      session.orderId,
    );
    callback.onVerify(session.orderId);

    await expect(result).resolves.toMatchObject({ type: 'error' });
    expect(CFPaymentGatewayService.removeCallback).toHaveBeenCalledTimes(2);
  });

  it('only treats an error callback for the active order as cancellation', () => {
    const activeError = {
      type: 'error' as const,
      orderId: session.orderId,
      errorCode: 'user_dropped',
      errorType: 'user_cancelled',
    };

    expect(isCashfreeCancellationForOrder(activeError, session.orderId)).toBe(true);
    expect(isCashfreeCancellationForOrder(activeError, 'previous-order')).toBe(false);
    expect(
      isCashfreeCancellationForOrder(
        { ...activeError, orderId: '' },
        session.orderId,
      ),
    ).toBe(false);
  });

  it('ignores callbacks from a superseded checkout session', async () => {
    const first = startCashfreeTransaction(session);
    const firstResult = first.then(
      () => 'resolved',
      error => error.message,
    );
    const firstCallback = jest.mocked(CFPaymentGatewayService.setCallback).mock
      .calls[0][0];
    const secondSession = { ...session, orderId: 'second-order' };
    const second = startCashfreeTransaction(secondSession);
    const secondCallback = jest.mocked(CFPaymentGatewayService.setCallback).mock
      .calls[1][0];

    await expect(firstResult).resolves.toBe(
      'Cashfree checkout was superseded.',
    );
    firstCallback.onError(
      new CFErrorResponse({ code: 'user_dropped', type: 'user_cancelled' }),
      session.orderId,
    );
    secondCallback.onVerify(secondSession.orderId);

    await expect(second).resolves.toEqual({
      type: 'verify',
      orderId: secondSession.orderId,
    });
  });
});
