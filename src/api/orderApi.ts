import { quickCartApi } from './quickCartApi';

export interface OrderItem {
  product?:
    | string
    | {
        _id: string;
        name?: string;
        image?: string;
        price?: number;
        discountPrice?: number;
      };
  vendor?:
    | string
    | {
        _id: string;
        shopName?: string;
        address?: string;
        city?: string;
        state?: string;
        pincode?: string;
        latitude?: number;
        longitude?: number;
      };
  name: string;
  image?: string | null;
  price: number;
  discountedPrice?: number;
  quantity: number;
  variantId?: string;
  variantQuantity?: number;
  variantUnit?: string;
}

export interface OrderAddress {
  _id?: string;
  fullName?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
}

export type OrderStatus =
  | 'Placed'
  | 'Accepted'
  | 'Out for Delivery'
  | 'Delivered';

export interface MyOrder {
  _id: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentMethod:
    | 'COD'
    | 'RAZORPAY'
    | 'RAZORPAY_FAKE'
    | 'PAYTM'
    | 'CASHFREE';
  createdAt: string;
  updatedAt?: string;
  address?: OrderAddress | string;
}

interface OrdersResponse {
  success: boolean;
  message?: string;
  data: MyOrder[];
}

export interface SingleOrderResponse {
  success: boolean;
  message?: string;
  data: MyOrder;
}

export interface CreateOrderRequest {
  addressId: string;
  paymentMethod: 'COD';
  paymentId?: string;
  items: Array<{ productId: string; variantId: string; quantity: number }>;
  expectedTotal?: number;
}

export interface CheckoutSummaryRequest {
  donationSelected?: boolean;
  items: Array<{ productId: string; variantId: string; quantity: number }>;
}

export interface CheckoutSummaryResponse {
  success: boolean;
  message?: string;
  data: {
    subtotal: number;
    shippingAmount: number;
    donationAmount: number;
    totalAmount: number;
    items: Array<{ productId: string; variantId: string; name: string; image?: string; variantQuantity: number; variantUnit: string; quantity: number; price: number; discountPrice?: number; sellingPrice: number; itemTotal: number }>;
  };
}

interface CreateOrderResponse {
  success: boolean;
  message: string;
  data: MyOrder;
}

export const orderApi = quickCartApi.injectEndpoints({
  endpoints: builder => ({
    getCheckoutSummary: builder.mutation<CheckoutSummaryResponse, CheckoutSummaryRequest>({
      query: body => ({ url: '/orders/checkout-summary', method: 'POST', body }),
    }),
    createOrder: builder.mutation<CreateOrderResponse, CreateOrderRequest>({
      query: body => ({
        url: '/orders',
        method: 'POST',
        body,
      }),
    }),

    getMyOrders: builder.query<OrdersResponse, void>({
      query: () => ({
        url: '/orders/my-orders',
        method: 'GET',
      }),
    }),

    getOrderById: builder.query<SingleOrderResponse, string>({
      query: orderId => ({
        url: `/orders/${encodeURIComponent(orderId)}`,
        method: 'GET',
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCheckoutSummaryMutation,
  useCreateOrderMutation,
  useGetMyOrdersQuery,
  useGetOrderByIdQuery,
} = orderApi;
