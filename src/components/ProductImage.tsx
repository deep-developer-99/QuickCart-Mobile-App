import React from 'react';
import type { ImageResizeMode, ImageStyle, StyleProp } from 'react-native';
import SubcategoryImage from './SubcategoryImage';

type Props = {
  name: string;
  image?: string | null;
  style: StyleProp<ImageStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  fallbackFontSize?: number;
  accessibilityLabel?: string;
  resizeMode?: ImageResizeMode;
};

export default function ProductImage(props: Props) {
  return <SubcategoryImage {...props} />;
}
