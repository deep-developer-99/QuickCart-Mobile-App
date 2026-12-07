import {
  CFCallback,
  CFPaymentGatewayService,
} from 'react-native-cashfree-pg-sdk';
import { CFEnvironment, CFSession } from 'cashfree-pg-api-contract';
import { stagingExternalIntegrationsDisabled } from '../config/mobileRuntime';

export interface CashfreeTransactionSession {
  paymentId: string;
  orderId: string;
  paymentSessionId: string;
  amount: number;
  currency: 'INR';
  environment: 'SANDBOX' | 'PRODUCTION';
}

export type CashfreeCheckoutCallbackResult =
  | { type: 'verify'; orderId: string }
  | { type: 'error'; orderId: string; errorCode: string; errorType: string };

export const isCashfreeCancellationForOrder = (
  result: CashfreeCheckoutCallbackResult | undefined,
  orderId: string,
) => result?.type === 'error' && result.orderId === orderId;

let activeCheckoutGeneration = 0;
let rejectActiveCheckout: ((error: Error) => void) | undefined;

/** Opens Cashfree hosted checkout. The backend must verify payment status afterward. */
export const startCashfreeTransaction = (
  session: CashfreeTransactionSession,
): Promise<CashfreeCheckoutCallbackResult> =>
  new Promise((resolve, reject) => {
    if (stagingExternalIntegrationsDisabled) {
      reject(new Error('Payments are disabled in staging.'));
      return;
    }
    rejectActiveCheckout?.(new Error('Cashfree checkout was superseded.'));
    const generation = ++activeCheckoutGeneration;
    let callbackHandled = false;
    const cleanup = () => {
      if (activeCheckoutGeneration !== generation) return;
      activeCheckoutGeneration += 1;
      rejectActiveCheckout = undefined;
      CFPaymentGatewayService.removeCallback();
    };
    const finish = (result: CashfreeCheckoutCallbackResult) => {
      if (callbackHandled || activeCheckoutGeneration !== generation) return;
      callbackHandled = true;
      cleanup();
      resolve(result);
    };
    const rejectThisCheckout = (error: Error) => {
      if (callbackHandled || activeCheckoutGeneration !== generation) return;
      callbackHandled = true;
      cleanup();
      reject(error);
    };
    rejectActiveCheckout = rejectThisCheckout;
    const callback: CFCallback = {
      onVerify: (orderID: string) => {
        finish({ type: 'verify', orderId: orderID });
      },
      onError: (error, orderID) => {
        finish({
          type: 'error',
          orderId: orderID,
          errorCode: error.getCode(),
          errorType: error.getType(),
        });
      },
    };

    try {
      CFPaymentGatewayService.removeCallback();
      CFPaymentGatewayService.setCallback(callback);
      const cfEnvironment =
        session.environment === 'PRODUCTION'
          ? CFEnvironment.PRODUCTION
          : CFEnvironment.SANDBOX;
      const cfSession = new CFSession(
        session.paymentSessionId,
        session.orderId,
        cfEnvironment,
      );
      CFPaymentGatewayService.doWebPayment(cfSession);
    } catch (error) {
      rejectThisCheckout(
        error instanceof Error
          ? error
          : new Error('Unable to open Cashfree checkout.'),
      );
    }
  });
