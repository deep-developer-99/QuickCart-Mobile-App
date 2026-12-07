import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useGetAddressesQuery, type Address } from '../api/addressApi';
import { AppText as Text } from './AppText';
import { useTheme } from '../theme';
import type { ThemeColors } from '../theme';

type Props = {
  visible: boolean;
  selectedAddressId?: string;
  onClose: () => void;
  onSelect: (address: Address) => void;
  onAddAddress: () => void;
  onEditAddress?: (address: Address) => void;
};

export default function SelectDeliveryAddressModal({
  visible,
  selectedAddressId,
  onClose,
  onSelect,
  onAddAddress,
  onEditAddress,
}: Props) {
  const { data, isLoading, isError, refetch } = useGetAddressesQuery();
  const addresses = data?.data ?? [];
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismissArea}
          onPress={onClose}
          accessibilityLabel={t('common.close', { defaultValue: 'Close' })}
        />
        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close address selection"
        >
          <Text style={styles.closeText}>×</Text>
        </Pressable>
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.sheet,
            { height: '82%', paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Text style={styles.heading}>Select delivery location</Text>
          <Pressable
            style={styles.add}
            onPress={onAddAddress}
            accessibilityRole="button"
          >
            <Text style={styles.addText}>＋ Add new address ›</Text>
          </Pressable>
          <Text style={styles.section}>Your saved addresses</Text>
          {isLoading ? (
            <View style={styles.state}>
              <ActivityIndicator color={styles.addText.color} />
              <Text style={styles.muted}>Loading addresses…</Text>
            </View>
          ) : isError ? (
            <View style={styles.state}>
              <Text style={styles.muted}>Unable to load addresses.</Text>
              <Pressable
                onPress={() => {
                  void refetch();
                }}
              >
                <Text style={styles.addText}>Try again</Text>
              </Pressable>
            </View>
          ) : addresses.length === 0 ? (
            <Text style={styles.muted}>
              No saved addresses yet. Add a delivery address to continue.
            </Text>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.list}
            >
              {addresses.map(address => (
                <AddressCard
                  key={address._id}
                  address={address}
                  selected={address._id === selectedAddressId}
                  onPress={() => onSelect(address)}
                  onEdit={
                    onEditAddress ? () => onEditAddress(address) : undefined
                  }
                  styles={styles}
                />
              ))}
            </ScrollView>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function AddressCard({
  address,
  selected,
  onPress,
  onEdit,
  styles,
}: {
  address: Address;
  selected: boolean;
  onPress: () => void;
  onEdit?: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const label = address.addressType || (address.isDefault ? 'Home' : 'Other');
  const icon =
    label.toLowerCase() === 'work'
      ? '▣'
      : label.toLowerCase() === 'hotel'
      ? '⌂'
      : '⌂';
  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, selected && styles.selectedCard]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <View style={styles.cardIcon}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <Text style={styles.type}>{label}</Text>
          <Text style={selected ? styles.selectedMark : styles.mark}>
            {selected ? '✓' : '○'}
          </Text>
        </View>
        <Text style={styles.address}>
          {[address.addressLine, address.city, address.state, address.pincode]
            .filter(Boolean)
            .join(', ')}
        </Text>
        <Text style={styles.muted}>
          {address.fullName} · {address.phone}
        </Text>
      </View>
      {onEdit ? (
        <Pressable
          onPress={event => {
            event.stopPropagation();
            onEdit();
          }}
          style={styles.editButton}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${label} address`}
          hitSlop={8}
        >
          <Text style={styles.editIcon}>✎</Text>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0,0,0,0.52)',
    },
    dismissArea: { ...StyleSheet.absoluteFill },
    sheet: {
      width: '100%',
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
      paddingTop: 22,
      overflow: 'hidden',
    },
    close: {
      position: 'absolute',
      zIndex: 2,
      alignSelf: 'center',
      bottom: '84%',
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeText: { color: colors.text, fontSize: 28, lineHeight: 30 },
    heading: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 18,
    },
    add: {
      minHeight: 54,
      borderRadius: 14,
      backgroundColor: '#168B43',
      alignItems: 'center',
      justifyContent: 'center',
    },
    addText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
    section: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
      marginTop: 22,
      marginBottom: 12,
    },
    list: { gap: 10, paddingBottom: 12 },
    card: {
      flexDirection: 'row',
      padding: 14,
      borderWidth: 1,
      borderColor: colors.grey50,
      borderRadius: 14,
      backgroundColor: colors.surface,
      gap: 12,
    },
    selectedCard: { borderColor: '#168B43', borderWidth: 2 },
    cardIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconText: { color: colors.text, fontSize: 17 },
    cardBody: { flex: 1 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
    type: { color: colors.text, fontWeight: '700' },
    address: { color: colors.text, marginTop: 6, lineHeight: 20 },
    muted: { color: colors.secondaryText, marginTop: 6 },
    selectedMark: { color: '#168B43', fontWeight: '800' },
    mark: { color: colors.secondaryText },
    editButton: {
      alignSelf: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
      gap: 2,
    },
    editIcon: { color: '#168B43', fontSize: 20 },
    editText: { color: '#168B43', fontSize: 11, fontWeight: '700' },
    state: { alignItems: 'center', gap: 8, padding: 24 },
  });
const useStyles = () => {
  const { theme } = useTheme();
  return React.useMemo(() => createStyles(theme.colors), [theme.colors]);
};
