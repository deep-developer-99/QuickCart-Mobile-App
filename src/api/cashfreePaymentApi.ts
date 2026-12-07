import { quickCartApi } from './quickCartApi';

export type CashfreePaymentMethod =
  | 'UPI_GPAY'
  | 'UPI_PHONEPE'
  | 'UPI_PAYTM'
  | 'UPI_OTHER'
  | 'CARD'
  | 'WALLET';

export interface CreateCashfreeSessionRequest {
  addressId: string;
  checkoutMode: 'cart';
  paymentMethod: CashfreePaymentMethod;
  items: Array<{ productId: string; variantId: string; quantity: number }>;
  expectedTotal?: number;
}

export interface CashfreeSessionResponse {
  success: boolean;
  data: {
    paymentId: string;
    orderId: string;
    paymentSessionId: string;
    amount: number;
    currency: 'INR';
    environment: 'SANDBOX' | 'PRODUCTION';
    canRetry?: boolean;
    retryMode?: Exclude<CashfreeRetryMode, 'blocked'>;
    code?: 'PAYMENT_SESSION_REUSED' | 'PAYMENT_RETRY_ALLOWED';
    reused?: boolean;
  };
}

export interface VerifyCashfreePaymentRequest {
  paymentId: string;
}

export type CashfreeRetryMode =
  | 'reuse_session'
  | 'create_new_session'
  | 'blocked';

export interface VerifyCashfreePaymentResponse {
  success: boolean;
  message?: string;
  data: {
    status:
      | 'paid'
      | 'pending'
      | 'failed'
      | 'unpaid'
      | 'paid_needs_review'
      | 'unavailable';
    paymentId: string;
    orderId?: string;
    transactionId?: string;
    providerStatus?: string;
    orderStatus?: string;
    paymentSessionId?: string;
    code?: string;
    canRetry?: boolean;
    retryMode?: CashfreeRetryMode;
    canResume?: boolean;
    cancelled?: boolean;
    items?: Array<{ productId: string; variantId: string; quantity: number }>;
    order?: unknown;
  };
}

export interface CancelCashfreePaymentRequest {
  paymentId: string;
}

export interface RecoverCashfreePaymentsRequest {
  items: Array<{ productId: string; variantId: string; quantity: number }>;
}

export interface RecoverCashfreePaymentsResponse {
  success: boolean;
  data: VerifyCashfreePaymentResponse['data'][];
}

export const cashfreePaymentApi = quickCartApi.injectEndpoints({
  endpoints: builder => ({
    createCashfreeSession: builder.mutation<
      CashfreeSessionResponse,
      CreateCashfreeSessionRequest
    >({
      query: body => ({
        url: '/orders/cashfree/session',
        method: 'POST',
        body,
      }),
    }),
    verifyCashfreePayment: builder.mutation<
      VerifyCashfreePaymentResponse,
      VerifyCashfreePaymentRequest
    >({
      query: body => ({ url: '/orders/cashfree/verify', method: 'POST', body }),
    }),
    recoverCashfreePayments: builder.mutation<
      RecoverCashfreePaymentsResponse,
      RecoverCashfreePaymentsRequest
    >({
      query: body => ({
        url: '/orders/cashfree/reconcile',
        method: 'POST',
        body,
      }),
    }),
    cancelCashfreePayment: builder.mutation<
      VerifyCashfreePaymentResponse,
      CancelCashfreePaymentRequest
    >({
      query: body => ({
        url: '/orders/cashfree/cancel',
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useCreateCashfreeSessionMutation,
  useVerifyCashfreePaymentMutation,
  useCancelCashfreePaymentMutation,
  useRecoverCashfreePaymentsMutation,
} = cashfreePaymentApi;
