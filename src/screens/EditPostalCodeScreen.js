import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ImageBackground,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { createPostalCode, getStaff, updatePostalCodes } from '../api/appointyClient';

const normalizeId = (value) => {
  const n = typeof value === 'number' ? value : parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

const EditPostalCodeScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  const { token, tenantId, user } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const postalCode = route.params?.postalCode || null;
  const onSaved = route.params?.onSaved;

  const isEdit = !!postalCode;
  const isStaff = user?.role === 'Staff';

  const initialId = useMemo(() => normalizeId(postalCode?.id ?? postalCode?.Id), [postalCode]);
  const [code, setCode] = useState((postalCode?.code ?? postalCode?.Code ?? '').toString());
  const [area, setArea] = useState((postalCode?.area ?? postalCode?.Area ?? '').toString());
  const [isEnabled, setIsEnabled] = useState(
    (postalCode?.isEnabled ?? postalCode?.IsEnabled ?? true) !== false
  );
  const [selectedStaffIds, setSelectedStaffIds] = useState(() => {
    const staff = postalCode?.staff ?? postalCode?.Staff ?? [];
    if (!Array.isArray(staff)) return [];
    return staff.map(normalizeId).filter((v) => v !== null);
  });

  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffModalVisible, setStaffModalVisible] = useState(false);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  useEffect(() => {
    const fetchStaff = async () => {
      try {
        setLoadingStaff(true);
        const staff = await getStaff(token, tenantId);
        setStaffList(staff || []);
      } catch (_e) {
        setStaffList([]);
      } finally {
        setLoadingStaff(false);
      }
    };

    if (!token || !tenantId) return;
    fetchStaff();
  }, [token, tenantId]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const staffButtonLabel = useMemo(() => {
    if (loadingStaff) return 'LOADING STAFF...';
    const count = selectedStaffIds.length;
    if (count === 0) return 'SELECT STAFF';
    return `${count} STAFF ASSIGNED`;
  }, [loadingStaff, selectedStaffIds]);

  const toggleStaff = (id) => {
    if (selectedStaffIds.includes(id)) {
      setSelectedStaffIds(selectedStaffIds.filter((x) => x !== id));
      return;
    }
    setSelectedStaffIds([...selectedStaffIds, id]);
  };

  const handleSave = async () => {
    if (isStaff) return;

    const trimmedCode = code.trim();
    const trimmedArea = area.trim();

    if (!trimmedCode) {
      Alert.alert('Error', 'Postal code is required');
      return;
    }
    if (!trimmedArea) {
      Alert.alert('Error', 'Area is required');
      return;
    }

    const payload = {
      ...(isEdit && initialId ? { id: initialId } : {}),
      code: trimmedCode,
      area: trimmedArea,
      staff: selectedStaffIds,
      isEnabled: !!isEnabled,
    };

    try {
      setLoading(true);
      if (isEdit) {
        await updatePostalCodes([payload], token, tenantId);
      } else {
        await createPostalCode(payload, token, tenantId);
      }
      if (onSaved) onSaved();
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e?.message || 'Failed to save postal code');
    } finally {
      setLoading(false);
    }
  };

  const renderStaffRow = ({ item }) => {
    const id = normalizeId(item?.id ?? item?.Id);
    if (!id) return null;
    const name = item?.name ?? item?.Name ?? 'Staff';
    const isSelected = selectedStaffIds.includes(id);

    return (
      <TouchableOpacity style={styles.staffRow} onPress={() => toggleStaff(id)} activeOpacity={0.7} testID={`editpostalcodescreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.staffRowLeft}>
          <Text style={styles.staffName}>{name}</Text>
        </View>
        {isSelected ? (
          <Ionicons name="checkmark-circle" size={24} color="#03A9F4" />
        ) : (
          <Ionicons name="ellipse-outline" size={24} color="#999" />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="editpostalcodescreen-touchableopacity-2-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEdit ? 'Edit Postal Code' : 'Add Postal Code'}</Text>
          <TouchableOpacity onPress={handleSave} disabled={loading || isStaff} testID="editpostalcodescreen-touchableopacity-3-btn">
            {loading ? (
              <ActivityIndicator size="small" color="#03A9F4" />
            ) : (
              <Text style={[styles.saveText, isStaff && styles.saveTextDisabled]}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <View style={styles.iconContainer}>
              <Ionicons name="location-outline" size={20} color="#666" />
            </View>
            <TextInput
              style={styles.input}
              placeholder="Postal code"
              placeholderTextColor="#999"
              value={code}
              onChangeText={setCode}
              editable={!isStaff}
            />
          </View>

          <View style={styles.inputContainer}>
            <View style={styles.iconContainer}>
              <Ionicons name="map-outline" size={20} color="#666" />
            </View>
            <TextInput
              style={styles.input}
              placeholder="Place name"
              placeholderTextColor="#999"
              value={area}
              onChangeText={setArea}
              editable={!isStaff}
            />
          </View>

          <TouchableOpacity
            style={[styles.selectStaffButton, isStaff && styles.selectStaffButtonDisabled]}
            onPress={() => !isStaff && setStaffModalVisible(true)}
            activeOpacity={0.7}
            disabled={isStaff}
           testID="editpostalcodescreen-touchableopacity-4-btn">
            <View style={styles.selectStaffLeft}>
              <Ionicons name="people-outline" size={20} color="#666" style={{ marginRight: 10 }} />
              <Text style={styles.selectStaffText}>{staffButtonLabel}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>

          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Status</Text>
            <TouchableOpacity
              style={styles.statusToggle}
              onPress={() => !isStaff && setIsEnabled(!isEnabled)}
              activeOpacity={0.7}
              disabled={isStaff}
             testID="editpostalcodescreen-touchableopacity-5-btn">
              <Ionicons
                name={isEnabled ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={isEnabled ? '#66CC33' : '#999'}
              />
              <Text style={[styles.statusValue, isEnabled ? styles.statusActive : styles.statusInactive]}>
                {isEnabled ? 'Active' : 'Inactive'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <Modal
          visible={staffModalVisible}
          animationType="slide"
          onRequestClose={() => setStaffModalVisible(false)}
        >
          <SafeAreaView style={styles.modalRoot} edges={[]}>
            <View style={[styles.modalHeader, { paddingTop: insets.top + 12 }]}>
              <TouchableOpacity onPress={() => setStaffModalVisible(false)} style={styles.modalBack} testID="editpostalcodescreen-touchableopacity-6-btn">
                <Ionicons name="chevron-back" size={28} color="#03A9F4" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Select Staff</Text>
              <TouchableOpacity onPress={() => setStaffModalVisible(false)} style={styles.modalDone} testID="editpostalcodescreen-touchableopacity-7-btn">
                <Text style={styles.modalDoneText}>Done</Text>
              </TouchableOpacity>
            </View>

            <FlatList
              data={staffList}
              keyExtractor={(s, i) => String(s?.id ?? s?.Id ?? i)}
              renderItem={renderStaffRow}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.staffList, { paddingBottom: insets.bottom + 16 }]}
            />
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'transparent',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
  },
  saveText: {
    fontSize: 17,
    color: '#03A9F4',
    fontWeight: '600',
  },
  saveTextDisabled: {
    color: '#999',
  },
  form: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F0F0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  iconContainer: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  selectStaffButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F0F0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  selectStaffButtonDisabled: {
    opacity: 0.6,
  },
  selectStaffLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  selectStaffText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    letterSpacing: 0.5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  statusLabel: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  statusToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#F0F0F0',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  statusActive: {
    color: '#2E7D32',
  },
  statusInactive: {
    color: '#C62828',
  },
  modalRoot: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalBack: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  modalDone: {
    padding: 4,
  },
  modalDoneText: {
    fontSize: 17,
    color: '#03A9F4',
    fontWeight: '600',
  },
  staffList: {
    paddingBottom: 16,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  staffRowLeft: {
    flex: 1,
    paddingRight: 12,
  },
  staffName: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
});

export default EditPostalCodeScreen;
