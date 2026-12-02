import { AppText as Text } from '../../components/AppText';
import React, { useMemo } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import type { CartProduct, ProductVariant } from '../../api/quickCartApi';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import type { MainTabParamList } from '../../navigation/MainTabNavigator';
import CartQuantityControl from '../../components/CartQuantityControl';
import WishlistHeartButton from '../../components/WishlistHeartButton';
import { Shimmer, SkeletonLine } from '../../components/skeletons/Shimmer';
import { typography, useTheme } from '../../theme';
import type { ThemeColors } from '../../theme';
import { hasVariantDiscount, lowestPricedVariant, variantDiscountPercentage, variantSellingPrice } from '../../utils/variantPricing';
import type { RootState } from '../../store/store';
import { useSelector } from 'react-redux';

type WishlistNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Wishlist'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const formatPrice = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const getCardVariant = (product: CartProduct): ProductVariant | undefined =>
  lowestPricedVariant(product.variants);

const WishlistProducts = ({ products, loading = false }: { products: CartProduct[]; loading?: boolean }) => {
  const styles = useStyles();
  const navigation = useNavigation<WishlistNavigation>();
  const { width } = useWindowDimensions();
  const cartLoading = useSelector((state: RootState) => Boolean(state.auth.user?.id && state.cart.hydratedForUserId !== state.auth.user.id));
  const cardGap = 10;
  const horizontalPadding = 12;
  const cardWidth = Math.max(1, (width - horizontalPadding * 2 - cardGap * 2) / 3);
  const rows = useMemo(() => {
    const result: CartProduct[][] = [];
    for (let index = 0; index < products.length; index += 3) result.push(products.slice(index, index + 3));
    return result;
  }, [products]);

  if (loading) {
    return (
      <View style={styles.skeletonList}>
        {[0, 1].map(row => (
          <View key={row} style={styles.row}>
            {[0, 1, 2].map(card => (
              <View key={card} style={[styles.card, { width: cardWidth }]}>
                <Shimmer style={styles.skeletonImage} />
                <SkeletonLine width="84%" style={styles.skeletonLine} />
                <SkeletonLine width="58%" style={styles.skeletonLineShort} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={row => row.map(product => product._id).join(':')}
      numColumns={1}
      contentContainerStyle={styles.listContent}
      columnWrapperStyle={undefined}
      showsVerticalScrollIndicator={false}
      renderItem={({ item: row }) => (
        <View style={styles.row}>
          {row.map(product => {
            const variant = getCardVariant(product);
            const sellingPrice = variantSellingPrice(variant);
            const discounted = hasVariantDiscount(variant);
            const rating = Number(product.rating);
            const reviews = Number(product.reviews);
            return (
              <View key={product._id} style={[styles.card, { width: cardWidth }]}>
                <View style={styles.imageFrame}>
                  <Pressable
                    style={styles.imagePressable}
                    onPress={() => navigation.navigate('ProductDetails', { product })}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${product.name}`}
                  >
                    {product.image ? (
                      <Image source={{ uri: product.image }} style={styles.productImage} resizeMode="contain" />
                    ) : (
                      <View style={styles.imageFallback}><Text style={styles.fallbackMark}>▧</Text></View>
                    )}
                  </Pressable>
                  <WishlistHeartButton
                    product={product}
                    buttonStyle={styles.heartButton}
                    heartStyle={styles.heartText}
                    addLabel={`Add ${product.name} to wishlist`}
                    removeLabel={`Remove ${product.name} from wishlist`}
                  />
                </View>

                <View style={styles.unitAddRow}>
                  <Text style={styles.unitText} numberOfLines={1}>{variant ? `${variant.quantity} ${variant.unit}` : ' '}</Text>
                  <View style={styles.addControl}>
                    <CartQuantityControl
                      productId={product._id}
                      productName={product.name}
                      productImage={product.image}
                      variants={product.variants}
                      selectedVariantId={variant?._id}
                      disabled={cartLoading || !variant || variant.stock <= 0}
                      compact
                    />
                  </View>
                </View>

                <Text style={styles.sellingPrice} numberOfLines={1}>{formatPrice(sellingPrice)}</Text>
                {discounted && variant ? (
                  <View style={styles.discountRow}>
                    <Text style={styles.mrp} numberOfLines={1}>{formatPrice(variant.price)}</Text>
                    <Text style={styles.discountText} numberOfLines={1}>{variantDiscountPercentage(variant)}% OFF on MRP</Text>
                  </View>
                ) : <View style={styles.discountSpacer} />}
                <Pressable onPress={() => navigation.navigate('ProductDetails', { product })} accessibilityRole="button">
                  <Text style={styles.productName}>{product.name}</Text>
                </Pressable>
                {Number.isFinite(rating) && rating > 0 ? (
                  <View style={styles.ratingRow}>
                    <Text style={styles.ratingStar}>★</Text>
                    <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
                    {Number.isFinite(reviews) && reviews > 0 ? <Text style={styles.reviewCount}>({reviews.toLocaleString('en-IN')})</Text> : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    />
  );
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  listContent: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 170 },
  skeletonList: { paddingHorizontal: 12, paddingTop: 12 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginBottom: 16 },
  card: { flexGrow: 0, flexShrink: 0, minWidth: 0 },
  skeletonImage: { width: '100%', aspectRatio: 0.86, borderRadius: 12, backgroundColor: colors.grey50 },
  skeletonLine: { height: 12, width: '84%', borderRadius: 6, backgroundColor: colors.grey50, marginTop: 10 },
  skeletonLineShort: { height: 12, width: '58%', borderRadius: 6, backgroundColor: colors.grey50, marginTop: 7 },
  imageFrame: { width: '100%', aspectRatio: 0.86, borderRadius: 12, borderWidth: 1, borderColor: colors.grey50, backgroundColor: colors.surface, overflow: 'hidden', position: 'relative' },
  imagePressable: { flex: 1 },
  productImage: { width: '100%', height: '100%' },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fallbackMark: { fontSize: 32, color: colors.grey100 },
  heartButton: { position: 'absolute', top: 7, right: 7, width: 29, height: 29, borderRadius: 15, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  heartText: { color: '#E53945', fontSize: 19, lineHeight: 22 },
  unitAddRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 6 },
  unitText: { ...typography.captionSemiBold, color: colors.text, flex: 1, minWidth: 0, fontSize: 11 },
  addControl: { width: '49%' },
  sellingPrice: { ...typography.heading3Bold, color: colors.text, fontSize: 20, lineHeight: 25, marginTop: 5 },
  discountRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 17 },
  mrp: { ...typography.captionRegular, color: colors.secondaryText, textDecorationLine: 'line-through', fontSize: 10 },
  discountText: { ...typography.captionSemiBold, color: '#168BCE', fontSize: 9, flexShrink: 1 },
  discountSpacer: { minHeight: 17 },
  productName: { ...typography.body2Medium, color: colors.text, fontSize: 12, lineHeight: 17, marginTop: 2 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  ratingStar: { color: '#F4B400', fontSize: 12 },
  ratingText: { ...typography.captionSemiBold, color: colors.text, fontSize: 10 },
  reviewCount: { ...typography.captionRegular, color: colors.secondaryText, fontSize: 9 },
});

const useStyles = () => {
  const { theme } = useTheme();
  return React.useMemo(() => createStyles(theme.colors), [theme.colors]);
};

export default WishlistProducts;
