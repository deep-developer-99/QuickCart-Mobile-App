import { AppText as Text, AppTextInput } from '../../components/AppText';
import React from 'react';
import {
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import BackButton from '../../components/common/BackButton';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import type { RootState } from '../../store/store';
import type { AppDispatch } from '../../store/store';
import { setCredentials } from '../../store/slices/authSlice';
import { quickCartApi, useUpdateCustomerNameMutation } from '../../api/quickCartApi';
import { spacing, typography, useTheme } from '../../theme';
import type { ThemeColors } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PersonalInformation'>;

const splitName = (name?: string | null) => {
  const normalized = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!normalized) return { firstName: '', lastName: '' };
  const [firstName, ...rest] = normalized.split(' ');
  return { firstName, lastName: rest.join(' ') };
};

const normalizeNamePart = (value: string) => value.trim().replace(/\s+/gu, ' ');
const validNamePart = (value: string) => /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u.test(value);
const getNameValidationError = (firstName: string, lastName: string, t: (key: string) => string) => {
  const first = normalizeNamePart(firstName);
  const last = normalizeNamePart(lastName);
  if (!first) return t('profile.information.firstNameRequired');
  if (!validNamePart(first)) return t('profile.information.invalidName');
  if (last && !validNamePart(last)) return t('profile.information.invalidName');
  if ([first, last].filter(Boolean).join(' ').length < 2) return t('profile.information.nameTooShort');
  return '';
};

const getCustomerNameSaveError = (error: unknown, t: (key: string) => string) => {
  const requestError = error as {
    status?: number | string;
    originalStatus?: number;
    data?: { message?: string };
  };
  const status = typeof requestError?.status === 'number'
    ? requestError.status
    : requestError?.originalStatus;
  if (status === 401) return t('profile.information.sessionExpired');
  if (status === 404) return t('profile.information.serviceUnavailable');
  if (status === 500) return t('profile.information.serverError');
  if (requestError?.data?.message) return requestError.data.message;
  if (status === 400) return t('profile.information.invalidName');
  return t('profile.information.updateFailed');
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

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { minHeight: 58, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  backButton: { width: 36, height: 44, alignItems: 'flex-start' },
  headerTitle: { ...typography.body1Medium, flex: 1, color: colors.text, textAlign: 'center' },
  headerAction: { minWidth: 52, alignItems: 'flex-end', justifyContent: 'center', paddingVertical: 8 },
  headerActionText: { ...typography.body2Medium, color: colors.cyan },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: 28, paddingBottom: 36 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.grey50 },
  avatarFallback: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  avatarInitials: { ...typography.heading1Bold, color: colors.white },
  fullName: { ...typography.heading3Bold, color: colors.text, textAlign: 'center', marginTop: 14, maxWidth: '100%' },
  fields: { width: '100%', gap: 12, marginTop: 30 },
  fieldGroup: { width: '100%' },
  field: { minHeight: 76, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 12 },
  lockedField: { backgroundColor: isDark ? colors.grey50 : '#F5F5F5' },
  fieldIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.grey50, alignItems: 'center', justifyContent: 'center' },
  fieldCopy: { flex: 1, minWidth: 0 },
  fieldLabel: { ...typography.captionRegular, color: colors.secondaryText, marginBottom: 3 },
  fieldValue: { ...typography.body2Medium, color: colors.text },
  lockedFieldValue: { color: colors.secondaryText },
  lockIcon: { width: 22, height: 24, alignItems: 'center', justifyContent: 'center' },
  fieldHelper: { ...typography.overlineRegular, color: colors.secondaryText, marginTop: 5, marginLeft: 4 },
  input: { ...typography.body2Medium, color: colors.text, padding: 0, minHeight: 24 },
  inlineError: { ...typography.captionRegular, color: colors.red, marginTop: 4 },
  formMessage: { ...typography.captionRegular, marginTop: 14, textAlign: 'center' },
  saveButton: { minHeight: 48, marginTop: 22, borderRadius: 12, backgroundColor: colors.cyan, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  saveButtonDisabled: { opacity: 0.45 },
  saveButtonText: { ...typography.body2Medium, color: colors.white },
  keyboardAvoiding: { flex: 1 },
});

const PersonalInformationScreen = ({ navigation }: Props) => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = React.useMemo(() => createStyles(theme.colors, theme.mode === 'dark'), [theme.colors, theme.mode]);
  const user = useSelector((state: RootState) => state.auth.user);
  const token = useSelector((state: RootState) => state.auth.token);
  const dispatch = useDispatch<AppDispatch>();
  const [updateCustomerName, { isLoading: isSaving }] = useUpdateCustomerNameMutation();
  const initialParts = splitName(user?.name);
  const explicitFirstName = (user as typeof user & { firstName?: string | null })?.firstName?.trim();
  const explicitLastName = (user as typeof user & { lastName?: string | null })?.lastName?.trim();
  const savedFirstName = explicitFirstName || initialParts.firstName;
  const savedLastName = explicitLastName || initialParts.lastName;
  const [isEditing, setIsEditing] = React.useState(false);
  const [firstNameInput, setFirstNameInput] = React.useState(savedFirstName);
  const [lastNameInput, setLastNameInput] = React.useState(savedLastName);
  const [formError, setFormError] = React.useState('');
  const [formSuccess, setFormSuccess] = React.useState('');
  const [profileImageFailed, setProfileImageFailed] = React.useState(false);
  const firstName = savedFirstName;
  const lastName = savedLastName;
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
  const validationError = getNameValidationError(firstNameInput, lastNameInput, t);
  const firstNameValidationError = !normalizeNamePart(firstNameInput)
    ? t('profile.information.firstNameRequired')
    : !validNamePart(normalizeNamePart(firstNameInput))
    ? t('profile.information.invalidName')
    : [normalizeNamePart(firstNameInput), normalizeNamePart(lastNameInput)].filter(Boolean).join(' ').length < 2
    ? t('profile.information.nameTooShort')
    : '';
  const lastNameValidationError = normalizeNamePart(lastNameInput) && !validNamePart(normalizeNamePart(lastNameInput))
    ? t('profile.information.invalidName')
    : '';
  const hasNameChanges = normalizeNamePart(firstNameInput) !== normalizeNamePart(savedFirstName) || normalizeNamePart(lastNameInput) !== normalizeNamePart(savedLastName);
  const startEditing = () => {
    setFirstNameInput(savedFirstName);
    setLastNameInput(savedLastName);
    setFormError('');
    setFormSuccess('');
    setIsEditing(true);
  };
  const cancelEditing = () => {
    setFirstNameInput(savedFirstName);
    setLastNameInput(savedLastName);
    setFormError('');
    setFormSuccess('');
    setIsEditing(false);
  };
  const saveName = async () => {
    if (!hasNameChanges || validationError || isSaving || !user || !token) return;
    setFormError('');
    setFormSuccess('');
    try {
      const normalizedFirstName = normalizeNamePart(firstNameInput);
      const normalizedLastName = normalizeNamePart(lastNameInput);
      const response = await updateCustomerName({ name: [normalizedFirstName, normalizedLastName].filter(Boolean).join(' ') }).unwrap();
      if (!response.success || !response.data) throw new Error(response.message || t('profile.information.updateFailed'));
      const returnedUser = response.data;
      if (returnedUser.id && returnedUser.id !== user.id) throw new Error(t('profile.information.updateFailed'));
      const updatedUser = {
        ...user,
        id: returnedUser.id || returnedUser._id || user.id,
        name: returnedUser.name,
        email: returnedUser.email || user.email,
        phone: returnedUser.phone ?? user.phone,
        profileImage: returnedUser.profileImage ?? user.profileImage,
        role: returnedUser.role || user.role,
      };
      dispatch(setCredentials({ user: updatedUser, token }));
      dispatch(quickCartApi.util.updateQueryData('getMe', undefined, draft => {
        draft.data = { ...draft.data, ...returnedUser, id: updatedUser.id };
      }));
      setFirstNameInput(normalizedFirstName);
      setLastNameInput(normalizedLastName);
      setFormSuccess(t('profile.information.nameUpdated'));
      setIsEditing(false);
    } catch (error) {
      setFormError(getCustomerNameSaveError(error, t));
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.goBack()} style={styles.backButton} />
        <Text style={styles.headerTitle}>{t('profile.personal')}</Text>
        <Pressable onPress={isEditing ? cancelEditing : startEditing} style={styles.headerAction} disabled={isSaving} accessibilityRole="button">
          <Text style={styles.headerActionText}>{isEditing ? t('profile.information.cancel') : t('profile.information.edit')}</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView style={styles.keyboardAvoiding} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { width }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {imageUri && !profileImageFailed ? (
          <Image source={{ uri: imageUri }} style={styles.avatar} onError={() => setProfileImageFailed(true)} />
        ) : (
          <ProfileFallback initials={initials} color={theme.colors.cyan} style={styles.avatarFallback} initialsStyle={styles.avatarInitials} />
        )}
        <Text style={styles.fullName} numberOfLines={2}>{isEditing ? [normalizeNamePart(firstNameInput), normalizeNamePart(lastNameInput)].filter(Boolean).join(' ') || notProvided : fullName || notProvided}</Text>
        <View style={styles.fields}>
          {fields.map(field => {
            const isLocked = field.icon === 'mail' || field.icon === 'phone';
            const helperText = field.icon === 'mail'
              ? t('profile.information.emailCannotChange')
              : field.icon === 'phone'
              ? t('profile.information.phoneCannotChange')
              : '';
            return (
            <View key={field.label} style={styles.fieldGroup}>
              <View style={[styles.field, isLocked && styles.lockedField]}>
                <View style={styles.fieldIcon}><FieldIcon kind={field.icon} color={theme.colors.secondaryText} /></View>
                <View style={styles.fieldCopy}>
                  <Text style={styles.fieldLabel}>{field.label}</Text>
                  {isEditing && !isLocked ? <>
                  <AppTextInput
                    value={field.label === t('profile.information.firstName') ? firstNameInput : lastNameInput}
                    onChangeText={value => {
                      if (field.label === t('profile.information.firstName')) setFirstNameInput(value);
                      else setLastNameInput(value);
                      setFormError('');
                      setFormSuccess('');
                    }}
                    style={styles.input}
                    placeholder={field.label === t('profile.information.firstName') ? t('profile.information.firstName') : t('profile.information.lastName')}
                    placeholderTextColor={theme.colors.secondaryText}
                    autoCapitalize="words"
                    autoCorrect={false}
                    accessibilityLabel={field.label}
                  />
                  {field.label === t('profile.information.firstName') && firstNameValidationError ? <Text style={styles.inlineError}>{firstNameValidationError}</Text> : null}
                  {field.label === t('profile.information.lastName') && lastNameValidationError ? <Text style={styles.inlineError}>{lastNameValidationError}</Text> : null}
                  </> : <Text style={[styles.fieldValue, isLocked && styles.lockedFieldValue]} selectable>{field.value}</Text>}
                </View>
                {isLocked ? <View style={styles.lockIcon} accessible accessibilityLabel={t('profile.information.readOnly')}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                    <Rect x="5" y="10" width="14" height="11" rx="2" stroke={theme.colors.secondaryText} strokeWidth="1.8" />
                    <Path d="M8 10V7a4 4 0 0 1 8 0v3" stroke={theme.colors.secondaryText} strokeWidth="1.8" strokeLinecap="round" />
                  </Svg>
                </View> : null}
              </View>
              {isLocked ? <Text style={styles.fieldHelper}>{helperText}</Text> : null}
            </View>
          );})}
        </View>
        {isEditing ? <>
          <Pressable onPress={saveName} disabled={isSaving || !hasNameChanges || Boolean(validationError)} style={[styles.saveButton, (isSaving || !hasNameChanges || Boolean(validationError)) && styles.saveButtonDisabled]} accessibilityRole="button">
            {isSaving ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.saveButtonText}>{t('profile.information.saveChanges')}</Text>}
          </Pressable>
          {formError ? <Text style={[styles.formMessage, { color: theme.colors.red }]}>{formError}</Text> : null}
        </> : null}
        {formSuccess ? <Text style={[styles.formMessage, { color: theme.colors.cyan }]}>{formSuccess}</Text> : null}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default PersonalInformationScreen;
