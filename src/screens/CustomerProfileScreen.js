import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  Image,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useActionSheet } from '@expo/react-native-action-sheet';
import * as ImagePicker from 'expo-image-picker';
import { useSelector } from 'react-redux';
import {
  getCustomerAppointments,
  getCustomerById,
  uploadCustomerProfileImage,
  updateCustomerPrivateNote,
} from '../api/appointyClient';
import {
  formatDate,
  formatDateTime,
  formatPhone,
  getAppointmentStart,
  getCustomerEmail,
  getCustomerId,
  getCustomerName,
  getPagedResults,
  normalizeDate,
  pickValue,
  sanitizeText,
  valueToText,
} from './customerProfileUtils';
import { isStaffRole } from '../utils/roles';

const BRAND_COLOR = '#03A9F4';

const menuItems = [
  { key: 'appointments', label: 'APPOINTMENTS', route: 'CustomerAppointments' },
  { key: 'gift', label: 'GIFT CERTIFICATES', route: 'CustomerGiftCertificates' },
  { key: 'payments', label: 'PAYMENTS', route: 'CustomerPayments' },
  { key: 'reviews', label: 'REVIEWS', route: 'CustomerReviews' },
  { key: 'journey', label: 'JOURNEY', route: 'CustomerJourney' },
  { key: 'notes', label: 'NOTES', route: 'CustomerNotes' },
];

const formatAddress = (customer) => {
  const profile = customer?.profile || customer?.Profile || {};
  const address = profile?.address || profile?.Address || customer?.address || customer?.Address || {};
  const address1 = valueToText(pickValue(address, ['address1', 'Address1'], ''));
  const address2 = valueToText(pickValue(address, ['address2', 'Address2'], ''));
  const city = valueToText(pickValue(address, ['cityName', 'CityName', 'city', 'City'], ''));
  const state = valueToText(pickValue(address, ['stateName', 'StateName', 'state', 'State'], ''));
  const zip = valueToText(pickValue(address, ['zipCode', 'ZipCode', 'zip', 'Zip'], ''));
  return [address1, address2, city, state, zip].filter(Boolean).join(', ') || '-';
};

const getInitials = (name) => {
  if (!name || name === 'Customer') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const InfoRow = ({ icon, label, value, isLast }) => (
  <View style={[styles.infoRow, !isLast && styles.infoRowBorder]}>
    <Ionicons name={icon} size={18} color={BRAND_COLOR} style={styles.infoIcon} />
    <View style={styles.infoContent}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || '-'}</Text>
    </View>
  </View>
);

const CustomerProfileScreen = ({ navigation, route }) => {
  const { token, tenantId, user } = useSelector((state) => state.auth);
  const { showActionSheetWithOptions } = useActionSheet();
  const seedCustomer = route.params?.customer || null;
  const seedCustomerId = route.params?.customerId || getCustomerId(seedCustomer);

  const [customer, setCustomer] = useState(seedCustomer);
  const [appointments, setAppointments] = useState([]);
  const [privateNote, setPrivateNote] = useState('');
  const [noteEditText, setNoteEditText] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [savingNote, setSavingNote] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const isStaffUser = isStaffRole(user?.role);

  const customerId = useMemo(() => getCustomerId(customer) || seedCustomerId, [customer, seedCustomerId]);

  const fetchProfile = useCallback(async (isPullToRefresh = false) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer details are unavailable.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isPullToRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    const [detailRes, appointmentsRes] = await Promise.allSettled([
      getCustomerById(customerId, token, tenantId),
      getCustomerAppointments(customerId, token, tenantId, { offset: 0, limit: 20, type: 0 }),
    ]);

    if (detailRes.status === 'fulfilled') {
      setCustomer(detailRes.value);
      const noteText = sanitizeText(
        pickValue(detailRes.value?.profile || detailRes.value?.Profile, ['note', 'Note'], '')
      );
      setPrivateNote(noteText);
    }

    if (appointmentsRes.status === 'fulfilled') {
      const sorted = [...getPagedResults(appointmentsRes.value)].sort((a, b) => {
        const dateA = normalizeDate(getAppointmentStart(a));
        const dateB = normalizeDate(getAppointmentStart(b));
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });
      setAppointments(sorted);
    } else {
      setAppointments([]);
    }

    if (detailRes.status !== 'fulfilled' && appointmentsRes.status !== 'fulfilled') {
      setError('Unable to load customer profile.');
    }

    setLoading(false);
    setRefreshing(false);
  }, [customerId, tenantId, token]);

  useEffect(() => {
    if (isStaffUser) {
      Alert.alert('Message', 'Customer information not available in staff login');
      navigation.goBack();
      return;
    }
    fetchProfile(false);
  }, [fetchProfile, isStaffUser, navigation]);

  const customerName = useMemo(() => getCustomerName(customer), [customer]);
  const customerEmail = useMemo(() => getCustomerEmail(customer), [customer]);
  const customerPhone = useMemo(() => formatPhone(customer), [customer]);
  const customerAddress = useMemo(() => formatAddress(customer), [customer]);

  const customerTimezone = useMemo(() => {
    const tz = customer?.timezone || customer?.Timezone;
    if (!tz) return null;
    const desc = pickValue(tz, ['description', 'Description', 'name', 'Name'], null);
    return desc ? sanitizeText(desc) : (typeof tz === 'string' ? tz : null);
  }, [customer]);

  const registrationDate = useMemo(() => {
    const profile = customer?.profile || customer?.Profile;
    return (
      pickValue(profile, ['createdOn', 'CreatedOn', 'registrationDate', 'RegistrationDate']) ||
      pickValue(customer, ['createdOn', 'CreatedOn', 'registrationDate', 'RegistrationDate'])
    );
  }, [customer]);

  const registeredUsing = useMemo(() => {
    return sanitizeText(
      pickValue(customer, ['registeredUsing', 'RegisteredUsing', 'signupSource', 'SignupSource'], '')
    );
  }, [customer]);

  const previousVisitDate = useMemo(() => {
    const profile = customer?.profile || customer?.Profile;
    const fromProfile = pickValue(profile, ['lastAppointmentDate', 'LastAppointmentDate']);
    if (normalizeDate(fromProfile)) return fromProfile;
    return getAppointmentStart(appointments[0]);
  }, [appointments, customer]);

  const registrationText = useMemo(() => {
    const dateStr = formatDate(registrationDate);
    return registeredUsing ? `${dateStr} (by ${registeredUsing})` : dateStr;
  }, [registrationDate, registeredUsing]);
  const customerProfilePicture = pickValue(customer, ['profilePicture', 'ProfilePicture'], null);

  const openNoteModal = () => {
    setNoteEditText(privateNote);
    setNoteModalVisible(true);
  };

  const onSavePrivateNote = async () => {
    if (!customerId) return;
    try {
      setSavingNote(true);
      await updateCustomerPrivateNote(customerId, noteEditText, token, tenantId);
      setPrivateNote(noteEditText);
      setCustomer((prev) => {
        if (!prev) return prev;
        const profile = prev.profile || prev.Profile || {};
        const updatedProfile = { ...profile, note: noteEditText, Note: noteEditText };
        return { ...prev, profile: updatedProfile, Profile: updatedProfile };
      });
      setNoteModalVisible(false);
      Alert.alert('Saved', 'Customer note updated successfully.');
    } catch (saveError) {
      console.error('Failed to update customer note:', saveError);
      Alert.alert('Error', 'Failed to update customer note.');
    } finally {
      setSavingNote(false);
    }
  };

  const onCallPress = () => {
    const contact = customer?.contactNumber || customer?.ContactNumber || {};
    const cell = pickValue(contact, ['cell', 'Cell'], '');
    if (!cell) {
      Alert.alert('Alert', 'No phone number available.');
      return;
    }
    Linking.openURL(`tel:${cell}`).catch(() => Alert.alert('Alert', 'Unable to make call.'));
  };

  const onEmailPress = () => {
    if (!customerEmail || customerEmail === '-' || !customerEmail.includes('@')) {
      Alert.alert('Alert', 'Invalid email address.');
      return;
    }
    Linking.openURL(`mailto:${customerEmail}`).catch(() => Alert.alert('Alert', 'Unable to open email.'));
  };

  const onPressSection = (item) => {
    navigation.navigate(item.route, { customerId, customer });
  };

  const onEditCustomer = useCallback(() => {
    if (!customerId || Number(customerId) === 1) return;
    navigation.navigate('AddCustomer', {
      isEditCustomer: true,
      customerId,
      customer,
      returnTo: 'CustomerProfile',
    });
  }, [customer, customerId, navigation]);

  const handleImageUpload = useCallback(async (imageUri) => {
    if (!customerId) return;

    try {
      setUploadingImage(true);
      const response = await uploadCustomerProfileImage(customerId, imageUri, token, tenantId);
      const uploadedImageUrl = typeof response === 'string'
        ? response
        : pickValue(response, ['profilePicture', 'ProfilePicture', 'url', 'Url'], null);

      if (uploadedImageUrl) {
        setCustomer((prev) => (
          prev
            ? { ...prev, profilePicture: uploadedImageUrl, ProfilePicture: uploadedImageUrl }
            : prev
        ));
      }

      await fetchProfile(false);
      Alert.alert('Success', 'Customer image updated successfully.');
    } catch (uploadError) {
      console.error('Failed to upload customer image:', uploadError);
      Alert.alert(
        'Error',
        uploadError?.response?.data?.message || uploadError?.message || 'Failed to upload customer image.'
      );
    } finally {
      setUploadingImage(false);
    }
  }, [customerId, fetchProfile, tenantId, token]);

  const pickImageFromGallery = useCallback(async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Permission to access photo library is required.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets?.length) {
        await handleImageUpload(result.assets[0].uri);
      }
    } catch (_error) {
      Alert.alert('Error', 'Failed to pick image from gallery.');
    }
  }, [handleImageUpload]);

  const captureImageFromCamera = useCallback(async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Required', 'Permission to access camera is required.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets?.length) {
        await handleImageUpload(result.assets[0].uri);
      }
    } catch (_error) {
      Alert.alert('Error', 'Failed to capture image.');
    }
  }, [handleImageUpload]);

  const onEditProfileImage = useCallback(() => {
    const options = ['Gallery', 'Capture', 'Cancel'];
    const cancelButtonIndex = 2;

    showActionSheetWithOptions(
      {
        options,
        cancelButtonIndex,
        title: 'Take Picture',
      },
      (buttonIndex) => {
        if (buttonIndex === 0) {
          pickImageFromGallery();
        } else if (buttonIndex === 1) {
          captureImageFromCamera();
        }
      }
    );
  }, [captureImageFromCamera, pickImageFromGallery, showActionSheetWithOptions]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={onEditCustomer}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.headerEditTouch}
         testID="customerprofilescreen-touchableopacity-1-btn">
          <Ionicons name="create-outline" size={22} color={BRAND_COLOR} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, onEditCustomer]);

  useEffect(() => {
    if (route.params?.refreshAt) {
      fetchProfile(false);
    }
  }, [fetchProfile, route.params?.refreshAt]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={BRAND_COLOR} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => fetchProfile(false)} testID="customerprofilescreen-touchableopacity-2-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const initials = getInitials(customerName);
  const isNotePlaceholder = !privateNote;
  const noteDisplayText = privateNote || "Notes help you track your customer. Your customer can't see these notes.";

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => fetchProfile(true)} />
        }
      >
        {/* Hero Header */}
        <View style={styles.heroHeader}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              {customerProfilePicture ? (
                <Image source={{ uri: customerProfilePicture }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.initialsText}>{initials}</Text>
              )}
              {uploadingImage ? (
                <View style={styles.avatarUploadingOverlay}>
                  <ActivityIndicator size="small" color="#fff" />
                </View>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onEditProfileImage}
              style={styles.avatarEditButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              disabled={uploadingImage}
             testID="customerprofilescreen-touchableopacity-3-btn">
              <Ionicons name="camera" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
          <Text style={styles.heroName}>{customerName}</Text>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionButton} onPress={onCallPress} testID="customerprofilescreen-touchableopacity-4-btn">
              <Ionicons name="call" size={20} color="#fff" />
              <Text style={styles.actionLabel}>CALL</Text>
            </TouchableOpacity>
            <View style={styles.actionSeparator} />
            <TouchableOpacity style={styles.actionButton} onPress={onEmailPress} testID="customerprofilescreen-touchableopacity-5-btn">
              <Ionicons name="mail" size={20} color="#fff" />
              <Text style={styles.actionLabel}>EMAIL</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Info Rows */}
        <View style={styles.card}>
          <InfoRow icon="call-outline" label="PHONE" value={customerPhone} />
          <InfoRow icon="mail-outline" label="EMAIL" value={customerEmail} />
          <InfoRow icon="location-outline" label="ADDRESS" value={customerAddress} />
          {!!customerTimezone && (
            <InfoRow icon="time-outline" label="TIMEZONE" value={customerTimezone} />
          )}
          <InfoRow icon="calendar-outline" label="REGISTRATION" value={registrationText} />
          <InfoRow icon="today-outline" label="LAST APPOINTMENT" value={formatDateTime(previousVisitDate)} isLast />
        </View>

        {/* Notes Section */}
        <View style={styles.card}>
          <View style={styles.noteHeader}>
            <Text style={styles.sectionLabel}>CUSTOMER NOTES</Text>
            <TouchableOpacity onPress={openNoteModal} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} testID="customerprofilescreen-touchableopacity-6-btn">
              <Ionicons name="pencil" size={16} color={BRAND_COLOR} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.noteText, isNotePlaceholder && styles.notePlaceholder]}>
            {noteDisplayText}
          </Text>
        </View>

        {/* Navigation Menu */}
        <View style={styles.card}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.key}
              style={[styles.menuRow, index === menuItems.length - 1 && styles.menuRowLast]}
              onPress={() => onPressSection(item)}
             testID={`customerprofilescreen-touchableopacity-7-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
              <Text style={styles.menuLabel}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color="#9A9A9A" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Note Edit Modal */}
      <Modal
        visible={noteModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setNoteModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 16 : 0}
        >
          <View style={styles.modalContainer}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalScrollContent}
            >
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Customer Notes</Text>
                <TouchableOpacity onPress={() => setNoteModalVisible(false)} testID="customerprofilescreen-touchableopacity-8-btn">
                  <Ionicons name="close" size={22} color="#333" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.modalTextInput}
                value={noteEditText}
                onChangeText={(text) =>
                  setNoteEditText(text.length > 3000 ? text.slice(0, 3000) : text)
                }
                placeholder="Notes help you track your customer. Your customer can't see these notes."
                placeholderTextColor="#9A9A9A"
                multiline
                textAlignVertical="top"
              />
              <Text style={styles.noteCounter}>
                {Math.max(0, 3000 - (noteEditText?.length || 0))} characters remaining.
              </Text>
              <TouchableOpacity
                style={[styles.saveButton, savingNote && styles.disabledButton]}
                onPress={onSavePrivateNote}
                disabled={savingNote}
               testID="customerprofilescreen-touchableopacity-9-btn">
                {savingNote ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Note</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F0F0',
  },
  contentContainer: {
    paddingBottom: 28,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 24,
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: BRAND_COLOR,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
  },
  heroHeader: {
    backgroundColor: BRAND_COLOR,
    paddingTop: 32,
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 10,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderWidth: 2,
    borderColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarUploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditButton: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#0288D1',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  heroName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 16,
    paddingHorizontal: 16,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.4)',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    gap: 6,
  },
  actionSeparator: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  actionLabel: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: '#fff',
    marginTop: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  infoRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  infoIcon: {
    marginTop: 1,
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A8A8A',
    marginBottom: 3,
    letterSpacing: 0.3,
  },
  infoValue: {
    fontSize: 14,
    color: '#252525',
    lineHeight: 20,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A8A8A',
    letterSpacing: 0.3,
  },
  noteText: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#252525',
    lineHeight: 20,
  },
  notePlaceholder: {
    color: '#B0B0B0',
  },
  menuRow: {
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E0E0E0',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuLabel: {
    fontSize: 14,
    color: '#4B4B4B',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    paddingBottom: 34,
    maxHeight: '85%',
  },
  modalScrollContent: {
    paddingBottom: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1B1B1D',
  },
  modalTextInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    minHeight: 130,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#222',
    backgroundColor: '#FAFAFA',
  },
  noteCounter: {
    marginTop: 6,
    fontSize: 11,
    color: '#7C7C7C',
  },
  saveButton: {
    marginTop: 14,
    backgroundColor: BRAND_COLOR,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  headerEditTouch: {
    marginRight: 12,
  },
  disabledButton: {
    opacity: 0.7,
  },
});

export default CustomerProfileScreen;
