import { AppText as Text } from '../../components/AppText';
import React, { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import {
  type Address,
  useGetAddressesQuery,
} from '../../api/addressApi';
import BackButton from '../../components/common/BackButton';
import {
  useCreateOrderMutation,
  useGetCheckoutSummaryMutation,
  type CheckoutSummaryResponse,
} from '../../api/orderApi';
import {
  useRecoverCashfreePaymentsMutation,
  useCreateCashfreeSessionMutation,
  useVerifyCashfreePaymentMutation,
  useCancelCashfreePaymentMutation,
  type VerifyCashfreePaymentResponse,
} from '../../api/cashfreePaymentApi';
import { startCashfreeTransaction } from '../../services/cashfreePaymentService';
import { normalizePaymentReferences, removePaymentReferenceById, retainPaymentReferencesAfterRecovery, samePaymentPurchase, upsertPaymentReference, type PaymentReference } from '../../services/paymentReferences';
import type { RootState, AppDispatch } from '../../store/store';
import { removePurchasedCartLines } from '../../store/slices/cartSlice';
import { variantSellingPrice } from '../../utils/variantPricing';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useTheme } from '../../theme';
import type { ThemeColors } from '../../theme';
import OrderSuccessIllustration from '../../assets/checkout/order-success.svg';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;
const pendingPaymentKey = (userId: string) => `quickcart:pending-payments:${userId}`;
type SavedPaymentReference = PaymentReference;
async function readPaymentReferences(userId: string): Promise<SavedPaymentReference[]> {
  const raw = await AsyncStorage.getItem(pendingPaymentKey(userId));
  if (!raw) return [];
  return normalizePaymentReferences(JSON.parse(raw) as unknown);
}
async function savePaymentReference(userId: string, reference: SavedPaymentReference) {
  const references = await readPaymentReferences(userId);
  await AsyncStorage.setItem(pendingPaymentKey(userId), JSON.stringify(upsertPaymentReference(references, reference)));
}
async function removePaymentReference(userId: string, paymentId: string) {
  const references = await readPaymentReferences(userId);
  const remaining = removePaymentReferenceById(references, paymentId);
  if (remaining.length) await AsyncStorage.setItem(pendingPaymentKey(userId), JSON.stringify(remaining));
  else await AsyncStorage.removeItem(pendingPaymentKey(userId));
}
const samePurchase = samePaymentPurchase;

type Step = 'payment' | 'success';
type PaymentMethod =
  | 'COD'
  | 'UPI_GPAY'
  | 'UPI_PHONEPE'
  | 'UPI_PAYTM'
  | 'UPI_OTHER'
  | 'CARD'
  | 'WALLET';

export default function CheckoutScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const styles = useStyles();
  const dispatch = useDispatch<AppDispatch>();
  const userId = useSelector((state: RootState) => state.auth.user?.id ?? '');
  const { items, hydratedForUserId } = useSelector((state: RootState) => state.cart);
  const cartLoading = Boolean(userId && hydratedForUserId !== userId);
  const { data: addressResponse, isLoading: addressLoading } =
    useGetAddressesQuery();
  const [createOrder, { isLoading: placingCartOrder }] =
    useCreateOrderMutation();
  const [getCheckoutSummary, { isLoading: verifyingCart }] = useGetCheckoutSummaryMutation();
  const [createCashfreeSession, { isLoading: creatingCashfreeSession }] =
    useCreateCashfreeSessionMutation();
  const [verifyCashfreePayment, { isLoading: verifyingCashfreePayment }] =
    useVerifyCashfreePaymentMutation();
  const [cancelCashfreePayment, { isLoading: cancellingCashfreePayment }] =
    useCancelCashfreePaymentMutation();
  const [recoverCashfreePayments] = useRecoverCashfreePaymentsMutation();

  const cartLines = React.useMemo(
    () => items.flatMap(item => item.product?._id && item.variantId ? [{ productId: item.product._id, variantId: item.variantId, quantity: item.quantity }] : []),
    [items],
  );
  const cartLinesKey = JSON.stringify(cartLines);
  const summaryIdentity = `${userId}:${cartLinesKey}`;
  const submissionInProgress = useRef(false);
  const [pendingPayments, setPendingPayments] = useState<SavedPaymentReference[]>([]);
  const pendingPaymentsRef = useRef<SavedPaymentReference[]>([]);
  const updatePendingPayments = (update: (previous: SavedPaymentReference[]) => SavedPaymentReference[]) => {
    pendingPaymentsRef.current = update(pendingPaymentsRef.current);
    setPendingPayments(pendingPaymentsRef.current);
  };
  const [paymentReferenceLoaded, setPaymentReferenceLoaded] = useState(false);
  const reconciliationStarted = useRef(false);
  React.useEffect(() => {
    let current = true;
    if (!userId) {
      pendingPaymentsRef.current = [];
      setPendingPayments([]);
      setPaymentReferenceLoaded(false);
      return;
    }
    pendingPaymentsRef.current = [];
    setPendingPayments([]);
    setPaymentReferenceLoaded(false);
    readPaymentReferences(userId).then(saved => {
      if (!current) return;
      pendingPaymentsRef.current = saved;
      setPendingPayments(saved);
      setPaymentReferenceLoaded(true);
    }).catch(() => { if (current) setPaymentReferenceLoaded(true); });
    return () => { current = false; };
  }, [userId]);
  const [verifiedIdentity, setVerifiedIdentity] = useState<string | null>(null);
  const [verifiedSummary, setVerifiedSummary] = useState<CheckoutSummaryResponse | null>(null);
  const [priceChangesAccepted, setPriceChangesAccepted] = useState(false);
  const [checkoutValidationError, setCheckoutValidationError] = useState('');
  React.useEffect(() => {
    if (!userId || cartLoading || cartLines.length === 0) { setVerifiedSummary(null); setVerifiedIdentity(null); return; }
    let current = true;
    setVerifiedIdentity(null);
    setVerifiedSummary(null);
    setCheckoutValidationError('');
    getCheckoutSummary({ items: cartLines }).unwrap()
      .then(summary => { if (current) { setVerifiedSummary(summary); setVerifiedIdentity(summaryIdentity); setPriceChangesAccepted(false); setCheckoutValidationError(''); } })
      .catch(error => {
        if (!current) return;
        console.warn('Checkout cart validation failed:', error);
        setVerifiedSummary(null);
        setCheckoutValidationError(error?.data?.message ?? 'Unable to verify current prices and stock. Check your connection and try again.');
      });
    return () => { current = false; };
  // cartLinesKey represents the stable line identifiers and quantities.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartLinesKey, cartLoading, getCheckoutSummary, userId]);

  const addresses: Address[] = addressResponse?.data ?? [];
  const placingOrder =
    placingCartOrder ||
    verifyingCart ||
    creatingCashfreeSession ||
    verifyingCashfreePayment ||
    cancellingCashfreePayment;

  const [step, setStep] = useState<Step>('payment');
  const addressId = route.params.addressId;
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const isOnlinePayment = payment !== null && payment !== 'COD';
  const [canResumeCurrentPayment, setCanResumeCurrentPayment] = useState(false);
  const [retryPaymentAvailable, setRetryPaymentAvailable] = useState(false);
  const [paymentStatusNotice, setPaymentStatusNotice] = useState<
    'cancelled' | 'pending' | 'unavailable' | null
  >(null);


  const total = verifiedSummary?.data.totalAmount ?? 0;
  const changedPrices = (verifiedSummary?.data.items ?? []).filter(verified => {
    const local = items.find(item => item.product._id === verified.productId && item.variantId === verified.variantId);
    const localPrice = local ? variantSellingPrice(local.product.variants?.find(variant => variant._id === local.variantId)) : 0;
    return Math.abs(localPrice - verified.sellingPrice) > 0.009;
  });
  const summaryLinesMatch = Boolean(verifiedSummary && verifiedSummary.data.items.length === cartLines.length && cartLines.every(line => verifiedSummary.data.items.some(item => item.productId === line.productId && item.variantId === line.variantId && item.quantity === line.quantity)));
  const hasUnacceptedPriceChanges = changedPrices.length > 0 && !priceChangesAccepted;
  const currentPaymentReferenceExists = pendingPayments.some(reference => samePurchase(reference.items, cartLines));
  const paymentBlockedByUnresolvedAttempt = currentPaymentReferenceExists &&
    payment !== 'COD' && !canResumeCurrentPayment;

  const selectedAddress = addresses.find(address => address._id === addressId);

  const placeOrder = async () => {
    if (submissionInProgress.current) return;
    if (!addressId || !addresses.some(address => address._id === addressId)) {
      Alert.alert(
        t('ui.checkout.selectAddress'),
        t('ui.checkout.selectAddressMessage'),
      );
      return;
    }

    if (items.length === 0) {
      Alert.alert(
        t('ui.checkout.emptyCart'),
        t('ui.checkout.emptyCartMessage'),
      );
      return;
    }
    if (!verifiedSummary || verifiedIdentity !== summaryIdentity || verifyingCart || !summaryLinesMatch) {
      Alert.alert(t('ui.checkout.paymentStatusUnavailable'), 'Current prices and stock are still being checked. Please try again.');
      return;
    }
    if (!payment) return;
    const matchingPending = pendingPaymentsRef.current.some(reference => samePurchase(reference.items, cartLines));
    if (matchingPending) {
      await reconcileSavedPayment();
    }
    if (hasUnacceptedPriceChanges) {
      Alert.alert(t('ui.checkout.reviewOrder'), 'Review and accept the updated item prices before continuing.');
      return;
    }

    submissionInProgress.current = true;
    try {
      if (isOnlinePayment) {
        const session = await createCashfreeSession({
          addressId,
          checkoutMode: 'cart',
          paymentMethod: payment as Exclude<PaymentMethod, 'COD'>,
          items: cartLines,
          expectedTotal: verifiedSummary.data.totalAmount,
        }).unwrap();
        const reference = { paymentId: session.data.paymentId, items: cartLines };
        updatePendingPayments(previous => upsertPaymentReference(previous, reference));
        await savePaymentReference(userId, reference);
        setRetryPaymentAvailable(false);
        setPaymentStatusNotice(null);

        let callbackResult:
          | Awaited<ReturnType<typeof startCashfreeTransaction>>
          | undefined;
        try {
          callbackResult = await startCashfreeTransaction(session.data);
        } catch (sdkError) {
          console.warn(
            'Cashfree checkout could not be opened:',
            sdkError,
          );
        }

        const verification =
          callbackResult?.type === 'error' &&
          callbackResult.orderId === session.data.orderId
            ? await cancelCashfreePayment({
                paymentId: session.data.paymentId,
              }).unwrap()
            : await verifyCashfreePayment({
                paymentId: session.data.paymentId,
              }).unwrap();

        if (verification.data.status === 'paid') {
          setCanResumeCurrentPayment(false);
          setPaymentStatusNotice(null);
          updatePendingPayments(previous => removePaymentReferenceById(previous, session.data.paymentId));
          await removePaymentReference(userId, session.data.paymentId);
          dispatch(removePurchasedCartLines({ userId, items: cartLines, originalCartItems: cartLines }));
          setStep('success');
          return;
        }

        if (verification.data.status === 'paid_needs_review') {
          setCanResumeCurrentPayment(false);
          setPaymentStatusNotice(null);
          Alert.alert(
            t('ui.checkout.paymentReceived'),
            t('ui.checkout.paymentReview'),
          );
          return;
        }

        if (verification.data.status === 'pending') {
          setCanResumeCurrentPayment(Boolean(verification.data.canResume));
          setPaymentStatusNotice('pending');
          return;
        }

        if (verification.data.status === 'unpaid') {
          setCanResumeCurrentPayment(Boolean(verification.data.canResume));
          setPaymentStatusNotice(null);
          return;
        }

        const wasCancelled = [
          'USER_DROPPED',
          'CANCELLED',
          'NO_PAYMENT_ATTEMPTS',
        ].includes(verification.data.providerStatus || '');
        if (wasCancelled) setPaymentStatusNotice('cancelled');
        else Alert.alert(
          t('ui.checkout.paymentNotCompleted'),
          t('ui.checkout.paymentFailed', { defaultValue: 'Payment failed. Please try again.' }),
        );
        setCanResumeCurrentPayment(false);
        setRetryPaymentAvailable(true);
        updatePendingPayments(previous => removePaymentReferenceById(previous, session.data.paymentId));
        await removePaymentReference(userId, session.data.paymentId);
        return;
      }

      const currentPayments = await recoverCashfreePayments({ items: cartLines }).unwrap();
      const unresolvedPayments = currentPayments.data.filter(
        entry => entry.status !== 'failed' && entry.status !== 'unpaid',
      );
      if (unresolvedPayments.length > 0) {
        Alert.alert(
          t('ui.checkout.paymentProcessing'),
          t('ui.checkout.paymentPending'),
        );
        return;
      }

      await createOrder({ addressId, paymentMethod: 'COD', items: cartLines, expectedTotal: verifiedSummary.data.totalAmount }).unwrap();
      dispatch(removePurchasedCartLines({ userId, items: cartLines, originalCartItems: cartLines }));

      setStep('success');
    } catch (error: any) {
      if (
        isOnlinePayment &&
        (error?.data?.code === 'PAYMENT_STATUS_UNAVAILABLE' ||
          error?.status === 'FETCH_ERROR')
      ) {
        setPaymentStatusNotice('unavailable');
      }
      if (isOnlinePayment && typeof error?.data?.paymentId === 'string') {
        const reference = { paymentId: error.data.paymentId, items: cartLines };
        updatePendingPayments(previous => upsertPaymentReference(previous, reference));
        try {
          await savePaymentReference(userId, reference);
        } catch (storageError) {
          console.warn('Unable to persist the unresolved Cashfree payment reference:', storageError);
        }
      }
      if (error?.data?.code === 'CHECKOUT_TOTAL_CHANGED') {
        try {
          const summary = await getCheckoutSummary({ items: cartLines }).unwrap();
          setVerifiedSummary(summary);
          setPriceChangesAccepted(false);
          setCheckoutValidationError('');
        } catch (refreshError) { console.warn('Unable to refresh checkout totals:', refreshError); }
      }
      if (
        !isOnlinePayment ||
        (error?.data?.code !== 'PAYMENT_STATUS_UNAVAILABLE' &&
          error?.status !== 'FETCH_ERROR')
      ) {
        Alert.alert(
          isOnlinePayment ? t('ui.checkout.paymentStatusUnavailable') : t('ui.checkout.orderFailed'),
          error?.data?.message ??
            (isOnlinePayment
              ? t('ui.checkout.paymentCheckAgain')
              : t('ui.checkout.unableToPlaceOrder')),
        );
      }
    } finally {
      submissionInProgress.current = false;
    }
  };

  const checkPendingPayment = async () => {
    if (pendingPayments.length === 0 || submissionInProgress.current) return;
    submissionInProgress.current = true;
    try {
      let foundPending = false;
      let foundFailure = false;
      let foundCancellation = false;
      let foundUnavailable = false;
      let foundNeedsReview = false;
      for (const reference of pendingPayments) {
        const verification = await verifyCashfreePayment({ paymentId: reference.paymentId }).unwrap();
        if (verification.data.status === 'paid') {
          setCanResumeCurrentPayment(false);
          await removePaymentReference(userId, reference.paymentId);
          updatePendingPayments(previous => removePaymentReferenceById(previous, reference.paymentId));
          dispatch(removePurchasedCartLines({ userId, items: reference.items, originalCartItems: reference.items }));
          if (samePurchase(reference.items, cartLines)) setStep('success');
        } else if (verification.data.status === 'failed') {
          if (samePurchase(reference.items, cartLines)) setCanResumeCurrentPayment(false);
          await removePaymentReference(userId, reference.paymentId);
          updatePendingPayments(previous => removePaymentReferenceById(previous, reference.paymentId));
          foundFailure = true;
          foundCancellation ||= [
            'USER_DROPPED',
            'CANCELLED',
            'NO_PAYMENT_ATTEMPTS',
          ].includes(verification.data.providerStatus || '');
        } else if (verification.data.status === 'pending') {
          foundPending = true;
          if (samePurchase(reference.items, cartLines)) {
            setCanResumeCurrentPayment(Boolean(verification.data.canResume));
          }
        } else if (verification.data.status === 'unpaid') {
          if (samePurchase(reference.items, cartLines)) {
            setCanResumeCurrentPayment(Boolean(verification.data.canResume));
          }
        } else if (verification.data.status === 'unavailable') {
          foundUnavailable = true;
        } else if (verification.data.status === 'paid_needs_review') {
          foundNeedsReview = true;
        }
      }
      if (foundUnavailable) setPaymentStatusNotice('unavailable');
      else if (foundPending) setPaymentStatusNotice('pending');
      else if (foundNeedsReview) {
        Alert.alert(
          t('ui.checkout.paymentReceived'),
          t('ui.checkout.paymentReview'),
        );
      } else if (foundFailure) {
        setRetryPaymentAvailable(true);
        if (foundCancellation) setPaymentStatusNotice('cancelled');
        else Alert.alert(
          t('ui.checkout.paymentNotCompleted'),
          t('ui.checkout.paymentFailed', { defaultValue: 'Payment failed. Please try again.' }),
        );
      } else {
        setPaymentStatusNotice(null);
      }
    } catch {
      setPaymentStatusNotice('unavailable');
    } finally { submissionInProgress.current = false; }
  };

  const reconcileSavedPayment = useCallback(async () => {
    if (!paymentReferenceLoaded || submissionInProgress.current || reconciliationStarted.current) return;
    if (pendingPayments.length === 0 && cartLines.length === 0) return;
    reconciliationStarted.current = true;
    submissionInProgress.current = true;
    try {
      let confirmedCurrentPurchase = false;
      let referencesToCheck = [...pendingPayments];
      const recoveredStatuses = new Map<string, VerifyCashfreePaymentResponse['data']>();
      const recoveredPaymentIds = new Set<string>();
      let serverRecoverySucceeded = false;
      if (cartLines.length > 0) {
        try {
          const recovered = await recoverCashfreePayments({ items: cartLines }).unwrap();
          serverRecoverySucceeded = true;
          for (const paymentStatus of recovered.data) {
            recoveredPaymentIds.add(paymentStatus.paymentId);
            if (!paymentStatus.items) continue;
            const reference = {
              paymentId: paymentStatus.paymentId,
              items: paymentStatus.items,
            };
            const existingReference = referencesToCheck.find(
              entry => entry.paymentId === reference.paymentId,
            );
            if (
              !existingReference ||
              !samePurchase(existingReference.items, reference.items)
            ) {
              referencesToCheck = upsertPaymentReference(referencesToCheck, reference);
              await savePaymentReference(userId, reference);
              updatePendingPayments(previous => upsertPaymentReference(previous, reference));
            }
            recoveredStatuses.set(paymentStatus.paymentId, paymentStatus);
            if (samePurchase(reference.items, cartLines)) {
              setCanResumeCurrentPayment(Boolean(paymentStatus.canResume));
            }
          }
        } catch (error) {
          console.warn('Unable to recover server-side Cashfree attempts:', error);
        }
      }
      if (serverRecoverySucceeded) {
        const obsoleteReferences = referencesToCheck.filter(
          reference =>
            samePurchase(reference.items, cartLines) &&
            !recoveredPaymentIds.has(reference.paymentId),
        );
        for (const reference of obsoleteReferences) {
          await removePaymentReference(userId, reference.paymentId);
          updatePendingPayments(previous =>
            removePaymentReferenceById(previous, reference.paymentId),
          );
        }
        referencesToCheck = retainPaymentReferencesAfterRecovery(
          referencesToCheck,
          cartLines,
          recoveredPaymentIds,
        );
      }
      for (const reference of referencesToCheck) {
        const verification = recoveredStatuses.get(reference.paymentId)
          ? { data: recoveredStatuses.get(reference.paymentId)! }
          : await verifyCashfreePayment({ paymentId: reference.paymentId }).unwrap();
        if (verification.data.status === 'paid' || verification.data.status === 'failed') {
          await removePaymentReference(userId, reference.paymentId);
          updatePendingPayments(previous => removePaymentReferenceById(previous, reference.paymentId));
          if (samePurchase(reference.items, cartLines)) {
            setPaymentStatusNotice(null);
          }
          if (verification.data.status === 'paid') {
            dispatch(removePurchasedCartLines({ userId, items: reference.items, originalCartItems: reference.items }));
            if (samePurchase(reference.items, cartLines)) confirmedCurrentPurchase = true;
          }
          if (verification.data.status === 'failed' && samePurchase(reference.items, cartLines)) {
            setCanResumeCurrentPayment(false);
            setRetryPaymentAvailable(true);
          }
        } else if (verification.data.status === 'unpaid') {
          if (samePurchase(reference.items, cartLines)) {
            setCanResumeCurrentPayment(Boolean(verification.data.canResume));
            setPaymentStatusNotice(null);
          }
        } else if (verification.data.status === 'paid_needs_review') {
          if (samePurchase(reference.items, cartLines)) setCanResumeCurrentPayment(false);
        } else if (verification.data.status === 'unavailable') {
          if (samePurchase(reference.items, cartLines)) {
            setPaymentStatusNotice('unavailable');
          }
        } else if (samePurchase(reference.items, cartLines)) {
          setCanResumeCurrentPayment(Boolean(verification.data.canResume));
          setPaymentStatusNotice('pending');
        }
      }
      if (confirmedCurrentPurchase) setStep('success');
    } catch {
      if (pendingPaymentsRef.current.length > 0) {
        setPaymentStatusNotice('unavailable');
      }
      return;
    } finally {
      submissionInProgress.current = false;
      reconciliationStarted.current = false;
    }
  }, [cartLines, dispatch, paymentReferenceLoaded, pendingPayments, recoverCashfreePayments, userId, verifyCashfreePayment]);

  React.useEffect(() => {
    const reconcileOnEntry = () => { reconcileSavedPayment().catch(() => undefined); };
    reconcileOnEntry();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') reconcileOnEntry();
    });
    return () => subscription.remove();
  }, [reconcileSavedPayment]);

  const goBack = () => navigation.goBack();

  if (cartLoading || addressLoading || (items.length > 0 && verifyingCart && !verifiedSummary)) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" />
          <Text style={styles.muted}>{t('ui.checkout.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (step === 'success') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.success}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.successIllustrationContainer}>
            <View style={styles.successArtwork}>
              <OrderSuccessIllustration
                width="100%"
                height="100%"
                style={styles.successIllustration}
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('ui.checkout.successIllustrationAlt')}
              />
            </View>
          </View>

          <Text style={styles.successTitle}>
            {t('ui.checkout.successTitle')}
          </Text>

          <Text style={styles.successText}>
            {t('ui.checkout.successMessage')}
          </Text>

          <Pressable
            style={styles.successButton}
            onPress={() =>
              navigation.replace('MainTabs', { screen: 'Categories' })
            }
            accessibilityRole="button"
          >
            <Text style={styles.successButtonText}>
              {t('ui.checkout.continueShopping')}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <Header title={t('ui.checkout.payment')} onBack={goBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >{step === 'payment' && (
          <>
            <View style={styles.reviewCard}>
              <Text style={styles.reviewLabel}>Amount to pay</Text>
              <Text style={styles.reviewValue}>{verifiedSummary ? `₹${total.toFixed(2)}` : 'Verifying total…'}</Text>
            </View>

            <View style={styles.paymentSection}>
              <Text style={styles.paymentGroupTitle}>
                {t('ui.checkout.payment')}
              </Text>
              <MethodRow
                title="UPI"
                subtitle="Choose an available UPI app in secure Cashfree checkout"
                icon="↗"
                selected={payment === 'UPI_OTHER'}
                onPress={() => setPayment('UPI_OTHER')}
              />
              <MethodRow
                title={t('ui.checkout.cards')}
                subtitle={t('ui.checkout.supportedCards')}
                icon="▤"
                selected={payment === 'CARD'}
                onPress={() => setPayment('CARD')}
              />
              <MethodRow
                title="Other online methods"
                subtitle="Availability depends on your Cashfree checkout"
                icon="▣"
                selected={payment === 'WALLET'}
                onPress={() => setPayment('WALLET')}
              />
              <MethodRow
                title={t('ui.checkout.cashOnDelivery')}
                subtitle={t('ui.checkout.payWhenArrives')}
                icon="₹"
                selected={payment === 'COD'}
                onPress={() => setPayment('COD')}
              />
            </View>

            {isOnlinePayment && (
        <Text style={styles.paymentNotice}>Secure online payments powered by Cashfree.</Text>
            )}

            {checkoutValidationError ? <Text style={styles.paymentNotice}>{checkoutValidationError}</Text> : null}
            {verifiedSummary && !summaryLinesMatch && <Text style={styles.paymentNotice}>Cart quantities changed. Return to Cart and review your items before payment.</Text>}
            {paymentStatusNotice ? (
              <View>
                <Text style={styles.paymentNotice}>
                  {paymentStatusNotice === 'cancelled'
                    ? t('ui.checkout.paymentCancelled', {
                        defaultValue: 'Payment cancelled. You can try again.',
                      })
                    : paymentStatusNotice === 'pending'
                      ? t('ui.checkout.paymentPending')
                      : t('ui.checkout.paymentNetworkFailure', {
                          defaultValue:
                            'Unable to check payment status. Please check your internet connection and try again.',
                        })}
                </Text>
                {(paymentStatusNotice === 'pending' ||
                  paymentStatusNotice === 'unavailable') && (
                  <Button
                    title={t('ui.checkout.checkPaymentStatus', {
                      defaultValue: 'Check payment status',
                    })}
                    onPress={checkPendingPayment}
                    disabled={placingOrder}
                  />
                )}
              </View>
            ) : null}

            {changedPrices.length > 0 && <View style={styles.reviewCard}>
              <Text style={styles.reviewLabel}>Some item prices changed</Text>
              {changedPrices.map(item => {
                const local = items.find(entry => entry.product._id === item.productId && entry.variantId === item.variantId);
                const previousPrice = local ? variantSellingPrice(local.product.variants?.find(variant => variant._id === item.variantId)) : 0;
                return <Text key={`${item.productId}:${item.variantId}`} style={styles.reviewText}>{item.name}: ₹{previousPrice.toFixed(2)} → ₹{item.sellingPrice.toFixed(2)}</Text>;
              })}
              {!priceChangesAccepted && <Button title="Accept updated prices" onPress={() => setPriceChangesAccepted(true)} />}
            </View>}
          </>
        )}</ScrollView>

      {step === 'payment' && (
        <View style={styles.reviewFooter}>
          <Button
            title={
              placingOrder
                ? isOnlinePayment
                  ? t('ui.checkout.processingPayment')
                  : t('ui.checkout.placingOrder')
                : isOnlinePayment
                ? canResumeCurrentPayment
                  ? t('ui.checkout.resumePayment', { defaultValue: 'Resume Payment' })
                  : retryPaymentAvailable
                    ? t('ui.checkout.retryPayment', { defaultValue: 'Retry Payment' })
                    : t('ui.checkout.payAmount', { amount: total.toFixed(2) })
                : t('ui.checkout.placeOrder')
            }
            disabled={placingOrder || !paymentReferenceLoaded || !payment || !verifiedSummary || verifiedIdentity !== summaryIdentity || !summaryLinesMatch || hasUnacceptedPriceChanges || !selectedAddress || paymentBlockedByUnresolvedAttempt}
            onPress={placeOrder}
          />
        </View>
      )}

    </SafeAreaView>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <BackButton onPress={onBack} style={styles.back} />
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSpacer} />
    </View>
  );
}

function MethodRow({
  title,
  subtitle,
  icon,
  selected,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.methodRow, selected && styles.paymentSelected]}
    >
      <View style={styles.methodIcon}>
        <Text style={styles.methodIconText}>{icon}</Text>
      </View>
      <View style={styles.paymentText}>
        <Text style={styles.paymentTitle}>{title}</Text>
        <Text style={styles.paymentSub}>{subtitle}</Text>
      </View>
      <View style={styles.radio}>
        {selected && <View style={styles.radioInner} />}
      </View>
    </Pressable>
  );
}

function Button({
  title,
  onPress,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const styles = useStyles();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors, mode: 'light' | 'dark') =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      padding: 16,
    },

    reviewContent: {
      paddingBottom: 16,
    },

    reviewFooter: {
      paddingTop: 4,
      paddingHorizontal: 16,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.grey50,
    },

    header: {
      height: 56,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.grey50,
    },

    back: {
      width: 36,
      height: 40,
      justifyContent: 'center',
    },

    backText: {
      fontSize: 36,
      color: colors.text,
      fontWeight: '300',
    },

    headerTitle: {
      flex: 1,
      fontSize: 16,
      color: colors.text,
      fontWeight: '600',
    },

    headerSpacer: {
      width: 36,
    },

    steps: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },

    step: {
      width: 74,
      alignItems: 'center',
    },

    circle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.grey100,
      alignItems: 'center',
      justifyContent: 'center',
    },

    circleCurrent: {
      backgroundColor: colors.control,
      borderColor: colors.control,
    },

    circleDone: {
      backgroundColor: colors.cyan,
      borderColor: colors.cyan,
    },

    circleText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.grey150,
    },

    circleTextActive: {
      color: colors.white,
    },

    stepLabel: {
      fontSize: 11,
      color: colors.grey150,
      marginTop: 5,
    },

    currentLabel: {
      color: colors.text,
      fontWeight: '600',
    },

    doneLabel: {
      color: colors.cyan,
      fontWeight: '600',
    },

    line: {
      flex: 1,
      height: 1,
      backgroundColor: colors.grey100,
      marginBottom: 18,
    },

    doneLine: {
      backgroundColor: colors.cyan,
    },

    sectionTitle: {
      fontSize: 17,
      color: colors.text,
      fontWeight: '600',
      marginBottom: 16,
    },

    address: {
      flexDirection: 'row',
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      marginBottom: 10,
      backgroundColor: colors.surface,
    },

    addressSelected: {
      borderColor: colors.cyan,
      backgroundColor: colors.cyan50,
    },

    radio: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.grey100,
      alignItems: 'center',
      justifyContent: 'center',
    },

    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.cyan,
    },

    addressContent: {
      flex: 1,
      marginLeft: 12,
    },

    addressName: {
      fontSize: 14,
      color: colors.text,
      fontWeight: '600',
      marginBottom: 4,
    },

    addressText: {
      fontSize: 13,
      color: colors.grey150,
      lineHeight: 20,
    },

    addAddressTitle: {
      fontSize: 15,
      color: colors.text,
      fontWeight: '600',
      marginTop: 10,
      marginBottom: 12,
    },

    field: {
      marginBottom: 14,
    },

    label: {
      fontSize: 13,
      color: colors.text,
      marginBottom: 7,
    },

    input: {
      height: 52,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      color: colors.text,
      backgroundColor: colors.surface,
      fontSize: 14,
    },

    button: {
      height: 54,
      borderRadius: 12,
      backgroundColor: colors.cyan,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 10,
    },

    buttonDisabled: {
      opacity: 0.55,
    },

    buttonText: {
      color: colors.control,
      fontSize: 15,
      fontWeight: '600',
    },

    payment: {
      minHeight: 82,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      backgroundColor: colors.surface,
    },

    paymentSelected: {
      borderColor: colors.cyan,
      backgroundColor: colors.cyan50,
    },

    paymentSection: {
      marginBottom: 18,
    },

    paymentGroupTitle: {
      fontSize: 15,
      color: colors.text,
      fontWeight: '700',
      marginBottom: 4,
    },

    paymentGroupSubtitle: {
      fontSize: 12,
      color: colors.grey150,
      marginBottom: 12,
    },

    upiGrid: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 12,
    },

    upiAppCard: {
      width: '31.5%',
      minHeight: 112,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: 6,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.surface,
    },

    upiAppIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },

    upiAppIconText: {
      color: colors.white,
      fontSize: 21,
      fontWeight: '800',
    },

    upiAppTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '600',
      marginBottom: 8,
    },

    smallRadio: {
      width: 16,
      height: 16,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.grey100,
      alignItems: 'center',
      justifyContent: 'center',
    },

    smallRadioSelected: {
      borderColor: colors.cyan,
    },

    smallRadioInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.cyan,
    },

    methodRow: {
      minHeight: 72,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      backgroundColor: colors.surface,
    },

    methodIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.cyan50,
      alignItems: 'center',
      justifyContent: 'center',
    },

    methodIconText: {
      color: colors.cyan,
      fontSize: 21,
      fontWeight: '700',
    },

    paymentNotice: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.grey150,
      marginBottom: 8,
      paddingHorizontal: 2,
    },

    paymentIcon: {
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.cyan50,
      alignItems: 'center',
      justifyContent: 'center',
    },

    paymentIconText: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.cyan,
    },

    paymentText: {
      flex: 1,
      marginLeft: 12,
    },

    paymentTitle: {
      fontSize: 14,
      color: colors.text,
      fontWeight: '600',
    },

    paymentSub: {
      fontSize: 11,
      color: colors.grey150,
      marginTop: 4,
    },

    summary: {
      marginTop: 8,
      marginBottom: 0,
    },

    summaryTitle: {
      fontSize: 16,
      color: colors.text,
      fontWeight: '600',
      marginBottom: 14,
    },

    orderItems: {
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 10,
      backgroundColor: colors.surface,
    },

    orderItemsEmpty: {
      marginBottom: 14,
      paddingVertical: 8,
    },

    orderItem: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    orderItemImageBox: {
      width: 56,
      height: 56,
      borderRadius: 8,
      backgroundColor: colors.cyan50,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },

    orderItemImage: {
      width: '100%',
      height: '100%',
    },

    orderItemPlaceholder: {
      fontSize: 20,
    },

    orderItemDetails: {
      flex: 1,
      minWidth: 0,
      marginHorizontal: 10,
    },

    orderItemName: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.text,
      fontWeight: '600',
    },

    orderItemMeta: {
      marginTop: 4,
      fontSize: 11,
      color: colors.grey150,
    },

    orderItemTotal: {
      fontSize: 12,
      color: colors.text,
      fontWeight: '600',
    },

    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 11,
    },

    muted: {
      fontSize: 12,
      color: colors.grey150,
    },

    value: {
      fontSize: 12,
      color: colors.grey150,
    },

    total: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 14,
    },

    totalLabel: {
      fontSize: 16,
      color: colors.text,
      fontWeight: '600',
    },

    totalValue: {
      fontSize: 17,
      color: colors.text,
      fontWeight: '600',
    },

    reviewCard: {
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      marginBottom: 18,
      backgroundColor: colors.surface,
    },

    reviewLabel: {
      fontSize: 14,
      color: colors.text,
      fontWeight: '600',
      marginBottom: 8,
    },

    reviewValue: {
      fontSize: 14,
      color: colors.text,
      fontWeight: '600',
      marginBottom: 3,
    },

    reviewText: {
      fontSize: 13,
      color: colors.grey150,
      lineHeight: 20,
    },

    success: {
      flexGrow: 1,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      paddingHorizontal: 16,
      paddingTop: 20,
      paddingBottom: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },

    successIllustrationContainer: {
      width: '100%',
      maxWidth: 420,
      maxHeight: 408,
      aspectRatio: 0.8,
      borderRadius: 28,
      backgroundColor: mode === 'dark' ? colors.surface : colors.cyan50,
      alignItems: 'center',
      justifyContent: 'center',
    },

    successIllustration: {
      width: '100%',
      height: '100%',
    },

    successArtwork: {
      width: '66%',
      aspectRatio: 1,
    },

    successTitle: {
      fontSize: 24,
      lineHeight: 30,
      fontFamily: 'PlusJakartaSans-Bold',
      color: colors.text,
      textAlign: 'center',
      marginTop: 24,
    },

    successText: {
      fontSize: 13,
      lineHeight: 21,
      fontFamily: 'PlusJakartaSans-Regular',
      color: colors.secondaryText,
      textAlign: 'center',
      marginTop: 14,
    },

    successButton: {
      width: '100%',
      minHeight: 60,
      borderRadius: 12,
      backgroundColor: mode === 'dark' ? colors.cyan : colors.black,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 24,
    },

    successButtonText: {
      color: colors.white,
      fontSize: 14,
      fontFamily: 'PlusJakartaSans-SemiBold',
    },

    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

const useStyles = () => {
  const { theme, mode } = useTheme();
  return React.useMemo(
    () => createStyles(theme.colors, mode),
    [theme.colors, mode],
  );
};
