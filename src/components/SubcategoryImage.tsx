import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageStyle, type ImageResizeMode, type StyleProp } from 'react-native';
import { subcategoryInitials } from '../utils/subcategoryInitials';

type Props = {
  name?: string | null;
  image?: string | null;
  style: StyleProp<ImageStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  fallbackFontSize?: number;
  accessibilityLabel?: string;
  resizeMode?: ImageResizeMode;
};

const SubcategoryImage = ({
  name,
  image,
  style,
  imageStyle,
  fallbackFontSize = 18,
  accessibilityLabel,
  resizeMode = 'cover',
}: Props) => {
  const rawSource = typeof image === 'string' ? image.trim() : '';
  const source = (() => { try { const url = new URL(rawSource); return ['http:', 'https:'].includes(url.protocol) && url.hostname ? rawSource : ''; } catch { return ''; } })();
  const [failedSource, setFailedSource] = useState<string | null>(null);
  useEffect(() => setFailedSource(null), [source]);
  const showImage = Boolean(source) && failedSource !== source;

  return (
    <View style={[styles.container, style]} accessibilityLabel={accessibilityLabel}>
      {showImage ? (
        <Image
          key={source}
          source={{ uri: source }}
          style={imageStyle ?? StyleSheet.absoluteFill}
          resizeMode={resizeMode}
          onError={() => setFailedSource(source)}
          accessible={false}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: fallbackFontSize }]} numberOfLines={1} adjustsFontSizeToFit>
          {subcategoryInitials(name)}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E4F2F3',
  },
  initials: {
    color: '#4A6468',
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
  },
});

export default SubcategoryImage;
