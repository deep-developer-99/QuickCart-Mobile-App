import { AppText as Text } from '../../components/AppText';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import type { MyOrder, OrderStatus } from '../../api/orderApi';
import { useGetOrderByIdQuery } from '../../api/orderApi';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import BackButton from '../../components/common/BackButton';
import { radius, spacing, typography, useTheme } from '../../theme';
import DummyLiveOrderTracking from '../../components/DummyLiveOrderTracking';
import type { ThemeColors } from '../../theme';
import { Shimmer, SkeletonLine } from '../../components/skeletons/Shimmer';

type DetailsRoute = RouteProp<RootStackParamList, 'OrderDetails'>;

const STEPS: OrderStatus[] = [
  'Placed',
  'Accepted',
  'Out for Delivery',
  'Delivered',
];

const formatDate = (date?: string, locale?: string) =>
  date
    ? new Date(date).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const statusLabel = (status: string, t: (key: string) => string) => {
  const key: Record<string, string> = {
    placed: 'ui.status.placed',
    accepted: 'ui.status.accepted',
    'out for delivery': 'ui.status.outForDelivery',
    delivered: 'ui.status.delivered',
    completed: 'ui.status.delivered',
  };
  return key[status.trim().toLowerCase()]
    ? t(key[status.trim().toLowerCase()])
    : status;
};

const getItemImage = (item: MyOrder['items'][number]) => {
  if (item.image) return item.image;
  return item.product && typeof item.product === 'object'
    ? item.product.image
    : undefined;
};

const getOrderItemProductId = (
  item: MyOrder['items'][number],
): string | undefined => {
  if (typeof item.product === 'string') {
    return item.product;
  }

  if (item.product && typeof item.product === 'object') {
    return item.product._id;
  }

  return undefined;
};

const addressText = (address: unknown, fallback: string) => {
  if (!address) return fallback;
  if (typeof address === 'string') return address;
  if (typeof address !== 'object') return String(address);
  const value = address as Record<string, unknown>;
  return (
    [
      value.name,
      value.addressLine,
      value.address,
      value.city,
      value.state,
      value.pincode,
    ]
      .filter(Boolean)
      .join(', ') || fallback
  );
};

const OrderDetailsScreen = () => {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<DetailsRoute>();
  const { order: passedOrder, orderId } = params;
  const {
    data: singleOrderResponse,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetOrderByIdQuery(orderId ?? '', {
    skip: Boolean(passedOrder) || !orderId,
  });
  const order = passedOrder ?? singleOrderResponse?.data;
  const insets = useSafeAreaInsets();

  if (isLoading && !singleOrderResponse) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}><BackButton style={styles.backButton} onPress={() => navigation.goBack()} /><Text style={styles.headerTitle}>{t('ui.orderDetails.title')}</Text></View>
        <ScrollView contentContainerStyle={{ padding: 16 }}><SkeletonLine width={120} height={20} style={{ marginVertical: 14 }} />{[0, 1, 2].map(i => <View key={i} style={{ padding: 16, borderRadius: 14, backgroundColor: '#EEEEEE', marginBottom: 12 }}><Shimmer style={{ width: '55%', height: 15, borderRadius: 8 }} /><SkeletonLine width="90%" style={{ marginTop: 12 }} /><SkeletonLine width="45%" style={{ marginTop: 10 }} /></View>)}</ScrollView>
      </SafeAreaView>
    );
  }

  if (!order) {
    const status =
      error && typeof error === 'object' && 'status' in error
        ? error.status
        : undefined;
    const errorMessage =
      status === 401 || status === 403
        ? t('ui.orderDetails.signInRequired')
        : status === 404 || (!isError && !isLoading)
        ? t('ui.orderDetails.unavailable')
        : t('ui.orderDetails.loadError');
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <BackButton
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          />
          <Text style={styles.headerTitle}>{t('ui.orderDetails.title')}</Text>
        </View>
        <Text style={styles.muted}>{errorMessage}</Text>
        {isError && status !== 401 && status !== 403 ? (
          <Pressable style={styles.retryButton} onPress={() => refetch()}>
            <Text style={styles.retryText}>
              {t('ui.orderDetails.tryAgain')}
            </Text>
          </Pressable>
        ) : null}
      </SafeAreaView>
    );
  }

  const normalizedStatus = String(order.status).trim().toLowerCase();
  const isDelivered = ['delivered', 'completed'].includes(normalizedStatus);
  const currentStep = Math.max(0, STEPS.indexOf(order.status));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <BackButton
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={10}
        />
        <Text style={styles.headerTitle}>{t('ui.orderDetails.title')}</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + spacing.lg, spacing.xxxl) },
        ]}
      >
        <View style={styles.hero}>
          <View>
            <Text style={styles.eyebrow}>
              {t('ui.orderDetails.orderNumber', {
                id: order._id.slice(-8).toUpperCase(),
              })}
            </Text>
            <Text style={styles.heroTitle}>
              {order.status === 'Delivered'
                ? t('ui.orderDetails.delivered')
                : t('ui.orderDetails.onTheWay')}
            </Text>
            <Text style={styles.muted}>
              {t('ui.orderDetails.placedOn', {
                date: formatDate(order.createdAt, i18n.language),
              })}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              order.status === 'Delivered' ? styles.delivered : styles.ongoing,
            ]}
          >
            <Text style={styles.statusText}>
              {statusLabel(order.status, t)}
            </Text>
          </View>
        </View>

        {!isDelivered
          ? (() => {
              const firstVendor = order.items.find(
                item => item.vendor && typeof item.vendor === 'object',
              )?.vendor;
              const vendor =
                firstVendor && typeof firstVendor === 'object'
                  ? firstVendor
                  : undefined;
              const delivery =
                order.address && typeof order.address === 'object'
                  ? (order.address as Record<string, unknown>)
                  : undefined;
              const deliveryCoordinates =
                delivery &&
                typeof delivery.latitude === 'number' &&
                typeof delivery.longitude === 'number'
                  ? {
                      latitude: delivery.latitude,
                      longitude: delivery.longitude,
                    }
                  : undefined;
              const vendorCoordinates =
                vendor &&
                typeof vendor.latitude === 'number' &&
                typeof vendor.longitude === 'number'
                  ? { latitude: vendor.latitude, longitude: vendor.longitude }
                  : undefined;
              const shopAddress = vendor
                ? [vendor.address, vendor.city, vendor.state, vendor.pincode]
                    .filter(
                      (part): part is string =>
                        typeof part === 'string' && Boolean(part.trim()),
                    )
                    .filter(
                      (part, index, parts) =>
                        parts.findIndex(
                          value =>
                            value.toLocaleLowerCase('en-IN') ===
                            part.toLocaleLowerCase('en-IN'),
                        ) === index,
                    )
                    .join(', ')
                : '';
              const deliveryAddress = addressText(
                order.address,
                t('ui.orderDetails.deliveryAddressSoon'),
              );
              return shopAddress || vendorCoordinates ? (
                <DummyLiveOrderTracking
                  shopName={vendor?.shopName || t('ui.tracking.shop')}
                  shopAddress={shopAddress}
                  shopCoordinates={vendorCoordinates}
                  deliveryAddress={deliveryAddress}
                  deliveryCoordinates={deliveryCoordinates}
                  status={order.status}
                />
              ) : (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    {t('ui.tracking.title')}
                  </Text>
                  <Text style={styles.muted}>
                    {t('ui.tracking.mapUnavailable')}
                  </Text>
                </View>
              );
            })()
          : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('ui.orderDetails.status')}</Text>
          <View style={styles.timeline}>
            {STEPS.map((step, index) => {
              const completed = index <= currentStep;
              return (
                <View style={styles.step} key={step}>
                  <View
                    style={[
                      styles.stepRail,
                      index < STEPS.length - 1 &&
                        index < currentStep &&
                        styles.activeRail,
                    ]}
                  />
                  <View style={[styles.stepDot, completed && styles.activeDot]}>
                    {completed ? <Text style={styles.check}>✓</Text> : null}
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      completed && styles.activeStepLabel,
                    ]}
                  >
                    {statusLabel(step, t)}
                  </Text>
                  {index === currentStep ? (
                    <Text style={styles.stepHint}>
                      {t('ui.orderDetails.currentStatus')}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('ui.orderDetails.items', { count: order.items.length })}
          </Text>

          {order.items.map((item, index) => {
            const image = getItemImage(item);
            const productId = getOrderItemProductId(item);
            const price = item.discountedPrice ?? item.price;

            return (
              <Pressable
                key={`${order._id}-${index}`}
                disabled={!productId}
                onPress={() => {
                  if (!productId) return;

                  navigation.navigate('ProductDetails', {
                    productId,
                  });
                }}
                style={({ pressed }) => [
                  styles.item,
                  index > 0 && styles.itemDivider,
                  pressed && productId ? { opacity: 0.7 } : undefined,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`View ${item.name} product details`}
              >
                <View style={styles.imageBox}>
                  {image ? (
                    <Image
                      source={{ uri: image }}
                      style={styles.image}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.imageFallback}>QC</Text>
                  )}
                </View>

                <View style={styles.itemCopy}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {item.variantQuantity != null && item.variantUnit ? <Text>{item.variantQuantity} {item.variantUnit}</Text> : null}
                  <Text style={styles.itemMeta}>
                    {t('ui.orderDetails.quantity', { count: item.quantity })}
                  </Text>
                </View>
                <Text style={styles.itemPrice}>
                  ₹{(price * item.quantity).toFixed(2)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('ui.orderDetails.deliveryDetails')}
          </Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {t('ui.orderDetails.address')}
            </Text>
            <Text style={styles.detailValue}>
              {addressText(
                order.address,
                t('ui.orderDetails.deliveryAddressSoon'),
              )}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {t('ui.orderDetails.payment')}
            </Text>
            <Text style={styles.detailValue}>
              {order.paymentMethod === 'COD'
                ? t('ui.orderDetails.cashOnDelivery')
                : t('ui.orderDetails.onlinePayment')}
            </Text>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {t('ui.orderDetails.itemTotal')}
            </Text>
            <Text style={styles.summaryValue}>
              ₹{order.totalAmount.toFixed(2)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {t('ui.orderDetails.deliveryFee')}
            </Text>
            <Text style={styles.free}>{t('ui.common.free')}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>
              {t('ui.orderDetails.totalPaid')}
            </Text>
            <Text style={styles.totalValue}>
              ₹{order.totalAmount.toFixed(2)}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    loading: { flex: 1 },
    header: {
      height: 76,
      borderBottomWidth: 1,
      borderBottomColor: colors.grey50,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
    },
    backButton: {
      width: 34,
      height: 42,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },
    backArrow: {
      fontSize: 40,
      lineHeight: 40,
      color: colors.text,
      marginTop: -5,
    },
    headerTitle: {
      ...typography.body2Medium,
      color: colors.text,
      marginLeft: spacing.sm,
    },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
    hero: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingVertical: spacing.md,
      marginBottom: spacing.sm,
    },
    eyebrow: {
      ...typography.overlineSemiBold,
      color: colors.secondaryText,
      marginBottom: spacing.xs,
    },
    heroTitle: {
      ...typography.heading3Bold,
      color: colors.text,
      marginBottom: spacing.xs,
    },
    muted: { ...typography.captionRegular, color: colors.secondaryText },
    statusBadge: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: radius.sm,
      marginLeft: spacing.sm,
    },
    ongoing: { backgroundColor: colors.red },
    delivered: { backgroundColor: colors.blue },
    statusText: { ...typography.overlineRegular, color: colors.white },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.grey50,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginTop: spacing.md,
    },
    sectionTitle: {
      ...typography.body2Medium,
      color: colors.text,
      marginBottom: spacing.lg,
    },
    timeline: { paddingLeft: spacing.xs },
    step: { minHeight: 50, paddingLeft: 32, position: 'relative' },
    stepRail: {
      position: 'absolute',
      left: 8,
      top: 17,
      bottom: -4,
      width: 2,
      backgroundColor: colors.grey50,
    },
    activeRail: { backgroundColor: colors.cyan },
    stepDot: {
      position: 'absolute',
      left: 0,
      top: 0,
      width: 18,
      height: 18,
      borderRadius: radius.pill,
      backgroundColor: colors.grey50,
      alignItems: 'center',
      justifyContent: 'center',
    },
    activeDot: { backgroundColor: colors.cyan },
    check: { color: colors.white, fontSize: 11, fontWeight: '700' },
    stepLabel: { ...typography.captionRegular, color: colors.secondaryText },
    activeStepLabel: { ...typography.captionSemiBold, color: colors.text },
    stepHint: {
      ...typography.overlineRegular,
      color: colors.cyan,
      marginTop: 2,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.sm,
    },
    itemDivider: { borderTopWidth: 1, borderTopColor: colors.grey50 },
    imageBox: {
      width: 64,
      height: 64,
      borderRadius: radius.md,
      overflow: 'hidden',
      backgroundColor: colors.cyan50,
      alignItems: 'center',
      justifyContent: 'center',
    },

    image: { width: '100%', height: '100%' },
    imageFallback: { ...typography.captionSemiBold, color: colors.cyan },
    itemCopy: { flex: 1, paddingHorizontal: spacing.md },
    itemName: { ...typography.body2Regular, color: colors.text },
    itemMeta: {
      ...typography.captionRegular,
      color: colors.secondaryText,
      marginTop: spacing.xs,
    },
    itemPrice: { ...typography.captionSemiBold, color: colors.text },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
    },
    detailLabel: {
      ...typography.captionRegular,
      color: colors.secondaryText,
      width: '28%',
    },
    detailValue: {
      ...typography.captionRegular,
      color: colors.text,
      textAlign: 'right',
      flex: 1,
    },
    summaryCard: { paddingTop: spacing.lg, marginTop: spacing.md },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    summaryLabel: { ...typography.captionRegular, color: colors.secondaryText },
    summaryValue: { ...typography.captionRegular, color: colors.text },
    free: { ...typography.overlineSemiBold, color: colors.cyan },
    totalRow: {
      borderTopWidth: 1,
      borderTopColor: colors.grey50,
      marginTop: spacing.sm,
      paddingTop: spacing.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    totalLabel: { ...typography.body2Medium, color: colors.text },
    totalValue: { ...typography.body2Medium, color: colors.text },
    retryButton: {
      alignSelf: 'center',
      marginTop: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.cyan,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    retryText: { ...typography.captionSemiBold, color: colors.white },
  });

const useStyles = () => {
  const { theme } = useTheme();
  return React.useMemo(() => createStyles(theme.colors), [theme.colors]);
};

export default OrderDetailsScreen;
