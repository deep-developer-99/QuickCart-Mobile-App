import React, { memo, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

const BASE = '#EEEEEE';
const HIGHLIGHT = '#F8F8F8';

export const Shimmer = memo(({ style }: { style?: StyleProp<ViewStyle> }) => {
  const progress = useRef(new Animated.Value(0)).current;
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      try {
        const reduced = await AccessibilityInfo.isReduceMotionEnabled();
        if (mounted) setAllowed(!reduced && AppState.currentState === 'active');
      } catch { if (mounted) setAllowed(false); }
    };
    sync();
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', value => setAllowed(!value && AppState.currentState === 'active'));
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') { setAllowed(false); progress.stopAnimation(); progress.setValue(0); }
      else sync();
    });
    return () => { mounted = false; motion.remove(); app.remove(); progress.stopAnimation(); };
  }, [progress]);
  useEffect(() => {
    if (!allowed) { progress.stopAnimation(); progress.setValue(0); return; }
    const animation = Animated.loop(Animated.timing(progress, { toValue: 1, duration: 1350, easing: Easing.linear, useNativeDriver: true }));
    animation.start();
    return () => animation.stop();
  }, [allowed, progress]);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.base, style]}>
    {allowed ? <Animated.View style={[styles.band, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-240, 240] }) }, { skewX: '-18deg' }] }]} /> : null}
  </View>;
});

export const SkeletonLine = memo(({ width = '100%', height = 12, style }: { width?: DimensionValue; height?: number; style?: StyleProp<ViewStyle> }) => <Shimmer style={[{ width, height, borderRadius: Math.min(height / 2, 8) }, style]} />);

export const ProductGridSkeleton = memo(({ count = 6, columns = 3, style }: { count?: number; columns?: number; style?: ViewStyle }) => <View style={[styles.grid, style]}>{Array.from({ length: count }, (_, i) => <View key={i} style={[styles.card, { width: `${100 / columns - 2}%` }]}><Shimmer style={styles.image} /><SkeletonLine width="88%" style={styles.name} /><SkeletonLine width="55%" style={styles.price} /><SkeletonLine width="58%" height={28} style={styles.add} /></View>)}</View>);

const styles = StyleSheet.create({
  base: { backgroundColor: BASE, overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, width: 105, left: '50%', backgroundColor: HIGHLIGHT, opacity: 0.9 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { marginBottom: 18 },
  image: { width: '100%', aspectRatio: 1, borderRadius: 12 },
  name: { marginTop: 8 }, price: { marginTop: 6 }, add: { marginTop: 8, borderRadius: 8 },
});
