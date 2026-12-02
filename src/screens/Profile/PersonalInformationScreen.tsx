import { AppText as Text } from '../../components/AppText';
import React from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import BackButton from '../../components/common/BackButton';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import type { RootState } from '../../store/store';
import { spacing, typography, useTheme } from '../../theme';
import type { ThemeColors } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInformation'>;

const splitName = (name?: string | null) => {
  const normalized = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!normalized) return { firstName: '', lastName: '' };
  const [firstName, ...rest] = normalized.split(' ');
  return { firstName, lastName: rest.join(' ') };
};

const ProfileFallback = ({ initials, color, style, initialsStyle }: { initials: string; color: string; style: ReturnType<typeof createStyles>['avatarFallback']; initialsStyle: ReturnType<typeof createStyles>['avatarInitials'] }) => (
  <View style={[style, { backgroundColor: color }]}>
    {initials ? (
      <Text style={initialsStyle}>{initials}</Text>
    ) : (
      <Svg width={42} height={42} viewBox="0 0 24 24" fill="none">
        <Circle cx="12" cy="8" r="4" fill="#FFFFFF" />
        <Path d="M4 21c.5-4.4 3.3-7 8-7s7.5 2.6 8 7" fill="#FFFFFF" />
      </Svg>
    )}
  </View>
);

const FieldIcon = ({ kind, color }: { kind: 'person' | 'mail' | 'phone'; color: string }) => {
  if (kind === 'mail') {
    return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none"><Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth="1.6" /><Path d="m4 7 8 6 8-6" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></Svg>;
  }
  if (kind === 'phone') {
    return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none"><Path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke={color} strokeWidth="1.6" /><Path d="M10 18h4" stroke={color} strokeWidth="1.6" strokeLinecap="round" /></Svg>;
  }
  return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none"><Circle cx="12" cy="8" r="3.5" stroke={color} strokeWidth="1.6" /><Path d="M5 20c.5-3.8 2.8-6 7-6s6.5 2.2 7 6" stroke={color} strokeWidth="1.6" strokeLinecap="round" /></Svg>;
};

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 58, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  backButton: { width: 36, height: 44, alignItems: 'flex-start' },
  headerTitle: { ...typography.body1Medium, flex: 1, color: colors.text, textAlign: 'center', marginRight: 36 },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: 28, paddingBottom: 36 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.grey50 },
  avatarFallback: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { ...typography.heading1Bold, color: colors.white },
  fullName: { ...typography.heading3Bold, color: colors.text, textAlign: 'center', marginTop: 14, maxWidth: '100%' },
  fields: { width: '100%', gap: 12, marginTop: 30 },
  field: { minHeight: 76, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.grey50, alignItems: 'center', justifyContent: 'center' },
  fieldCopy: { flex: 1, minWidth: 0 },
  fieldLabel: { ...typography.captionRegular, color: colors.secondaryText, marginBottom: 3 },
  fieldValue: { ...typography.body2Medium, color: colors.text },
});

const PersonalInformationScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = React.useMemo(() => createStyles(theme.colors), [theme.colors]);
  const user = useSelector((state: RootState) => state.auth.user);
  const [profileImageFailed, setProfileImageFailed] = React.useState(false);
  const { firstName: derivedFirstName, lastName: derivedLastName } = splitName(user?.name);
  const firstName = (user as typeof user & { firstName?: string | null })?.firstName?.trim() || derivedFirstName;
  const lastName = (user as typeof user & { lastName?: string | null })?.lastName?.trim() || derivedLastName;
  const fullName = typeof user?.name === 'string' ? user.name.trim().replace(/\s+/g, ' ') : '';
  const initials = fullName.split(' ').filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  const notProvided = t('profile.information.notProvided');
  const imageUri = typeof user?.profileImage === 'string' ? user.profileImage.trim() : '';
  const fields = [
    { label: t('profile.information.firstName'), value: firstName || notProvided, icon: 'person' as const },
    { label: t('profile.information.lastName'), value: lastName || notProvided, icon: 'person' as const },
    { label: t('profile.information.email'), value: typeof user?.email === 'string' && user.email.trim() ? user.email.trim() : notProvided, icon: 'mail' as const },
    { label: t('profile.information.phone'), value: typeof user?.phone === 'string' && user.phone.trim() ? user.phone.trim() : notProvided, icon: 'phone' as const },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} style={styles.backButton} />
        <Text style={styles.headerTitle}>{t('profile.personal')}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { width }]} showsVerticalScrollIndicator={false}>
        {imageUri && !profileImageFailed ? (
          <Image source={{ uri: imageUri }} style={styles.avatar} onError={() => setProfileImageFailed(true)} />
        ) : (
          <ProfileFallback initials={initials} color={theme.colors.cyan} style={styles.avatarFallback} initialsStyle={styles.avatarInitials} />
        )}
        <Text style={styles.fullName} numberOfLines={2}>{fullName || notProvided}</Text>
        <View style={styles.fields}>
          {fields.map(field => (
            <View key={field.label} style={styles.field}>
              <View style={styles.fieldIcon}><FieldIcon kind={field.icon} color={theme.colors.secondaryText} /></View>
              <View style={styles.fieldCopy}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <Text style={styles.fieldValue} selectable>{field.value}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default PersonalInformationScreen;
