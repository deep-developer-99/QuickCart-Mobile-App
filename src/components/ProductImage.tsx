import React from 'react';
import type { ImageStyle, StyleProp } from 'react-native';
import SubcategoryImage from './SubcategoryImage';

type Props = {
  name: string;
  image?: string | null;
  style: StyleProp<ImageStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  fallbackFontSize?: number;
  accessibilityLabel?: string;
};

export default function ProductImage(props: Props) {
  return <SubcategoryImage {...props} />;
}
