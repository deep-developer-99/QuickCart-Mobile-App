import { AppText as Text } from '../../components/AppText';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  useGetWishlistQuery,
} from '../../api/quickCartApi';
import { spacing, typography, useTheme } from '../../theme';
import type { ThemeColors } from '../../theme';
import EmptyWishlist from './EmptyWishlist';
import WishlistProducts from './WishlistProducts';
import BackButton from '../../components/common/BackButton';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store/store';
import { selectWishlistItems } from '../../store/slices/wishlistSlice';
import { useGetAddressesQuery } from '../../api/addressApi';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import type { MainTabParamList } from '../../navigation/MainTabNavigator';

type WishlistNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Wishlist'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const WishlistScreen = () => {
  const { t } = useTranslation();
  const styles = useStyles();
  const navigation = useNavigation<WishlistNavigation>();
  const wishlistProducts = useSelector(selectWishlistItems);
  const isWishlistLoaded = useSelector((state: RootState) => state.wishlist.isLoaded);
  const isWishlistLoading = useSelector((state: RootState) => state.wishlist.isLoading);
  const { data: addressResponse } = useGetAddressesQuery();
  const defaultAddress = addressResponse?.data?.find(address => address.isDefault) ?? addressResponse?.data?.[0];
  const deliveryLocation = defaultAddress
    ? [defaultAddress.addressLine, defaultAddress.city].filter(Boolean).join(', ')
    : t('home.currentLocation');
  const {
    isFetching,
    isError,
    refetch,
  } = useGetWishlistQuery();

  if (!isWishlistLoaded && isWishlistLoading && wishlistProducts.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <WishlistHeader navigation={navigation} styles={styles} deliveryLocation={deliveryLocation} />
        <WishlistProducts products={[]} loading />
      </SafeAreaView>
    );
  }

  if (!isWishlistLoaded && isError && wishlistProducts.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <WishlistHeader navigation={navigation} styles={styles} deliveryLocation={deliveryLocation} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>{t('ui.wishlist.loadError')}</Text>
          <Text style={styles.errorText}>
            {t('ui.wishlist.loadErrorDescription')}
          </Text>
          <Text style={styles.retryText} onPress={() => refetch()}>
            {t('common.tryAgain')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <WishlistHeader navigation={navigation} styles={styles} deliveryLocation={deliveryLocation} />
      {wishlistProducts.length === 0 ? (
        <EmptyWishlist />
      ) : (
        <WishlistProducts products={wishlistProducts} />
      )}

      {isFetching && wishlistProducts.length > 0 ? (
        <View style={styles.refreshIndicator} pointerEvents="none">
          <ActivityIndicator size="small" />
        </View>
      ) : null}
    </SafeAreaView>
  );
};

const WishlistHeader = ({
  navigation,
  styles,
  deliveryLocation,
}: {
  navigation: WishlistNavigation;
  styles: ReturnType<typeof createStyles>;
  deliveryLocation: string;
}) => {
  const { t } = useTranslation();
  return (
  <View style={styles.header}>
    <BackButton
      style={styles.backButton}
      onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home')}
      hitSlop={10}
    />
    <View style={styles.headerInfo}>
      <Text style={styles.headerTitle}>{t('ui.wishlist.title')}</Text>
      <Pressable style={styles.locationRow} onPress={() => navigation.navigate('ShippingAddress')} accessibilityRole="button">
        <Text style={styles.locationLabel}>{t('home.deliverTo')} </Text>
        <Text style={styles.locationValue} numberOfLines={1}>{deliveryLocation}</Text>
        <Text style={styles.locationChevron}>⌄</Text>
      </Pressable>
    </View>
    <Pressable style={styles.searchButton} onPress={() => navigation.navigate('Search')} accessibilityRole="button" accessibilityLabel={t('ui.common.searchPlaceholder')}>
      <Text style={styles.searchGlyph}>⌕</Text>
    </Pressable>
  </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      minHeight: 76,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      gap: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: colors.grey50,
    },
    backButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.grey50 },
    headerInfo: { flex: 1, minWidth: 0, minHeight: 54, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: 13, borderWidth: 1, borderColor: colors.grey50 },
    headerTitle: {
      ...typography.body2Medium,
      color: colors.text,
      fontSize: 15,
    },
    locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2, minWidth: 0 },
    locationLabel: { ...typography.captionRegular, color: colors.secondaryText, fontSize: 10 },
    locationValue: { ...typography.captionSemiBold, color: colors.cyan, fontSize: 10, flexShrink: 1 },
    locationChevron: { color: colors.secondaryText, fontSize: 14, marginLeft: 3 },
    searchButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.grey50, alignItems: 'center', justifyContent: 'center' },
    searchGlyph: { color: colors.text, fontSize: 27, lineHeight: 31 },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingText: {
      ...typography.body2Regular,
      color: colors.secondaryText,
      marginTop: 10,
    },
    errorContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 32,
    },
    errorTitle: {
      ...typography.heading3SemiBold,
      color: colors.text,
      textAlign: 'center',
    },
    errorText: {
      ...typography.body2Regular,
      color: colors.secondaryText,
      textAlign: 'center',
      marginTop: 8,
    },
    retryText: {
      ...typography.body2Medium,
      color: colors.cyan,
      marginTop: 18,
    },
    refreshIndicator: {
      position: 'absolute',
      top: 8,
      right: 16,
    },
  });

const useStyles = () => {
  const { theme } = useTheme();
  return React.useMemo(() => createStyles(theme.colors), [theme.colors]);
};

export default WishlistScreen;
