import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ImageBackground,
  TextInput,
  Alert,
  Modal,
  ActionSheetIOS,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  getPostalCodes,
  createPostalCode,
  updatePostalCodes,
  deletePostalCode,
  getStaff,
} from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const PostalCodeScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { token, tenantId, user } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const isStaff = user?.role === 'Staff';
  const staffId = user?.staffId ? parseInt(user.staffId, 10) : null;

  const [postalCodes, setPostalCodes] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [filteredPostalCodes, setFilteredPostalCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newPostalCode, setNewPostalCode] = useState('');
  const [newArea, setNewArea] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [selectedPostalCodes, setSelectedPostalCodes] = useState([]);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);

  const normalizeId = (value) => {
    const n = typeof value === 'number' ? value : parseInt(value, 10);
    return Number.isFinite(n) ? n : null;
  };

  const isLinkedToStaff = (postalCode) => {
    if (!isStaff || !staffId) return false;
    const staff = Array.isArray(postalCode?.staff) ? postalCode.staff : [];
    const normalized = staff.map(normalizeId).filter((v) => v !== null);
    return normalized.includes(0) || normalized.includes(staffId);
  };

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [postalCodesData, staffData] = await Promise.all([
        getPostalCodes(token, tenantId),
        getStaff(token, tenantId),
      ]);
      const pcs = postalCodesData || [];
      const staff = staffData || [];
      setPostalCodes(pcs);
      setStaffList(staff);

      const baseList = isStaff ? pcs.filter(isLinkedToStaff) : pcs;
      setFilteredPostalCodes(baseList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchText(text);
    if (isStaff) {
      if (text.trim() === '') {
        setFilteredPostalCodes(postalCodes.filter(isLinkedToStaff));
        return;
      }
      const filtered = postalCodes.filter(
        (pc) =>
          pc.code?.toLowerCase().includes(text.toLowerCase()) ||
          pc.area?.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredPostalCodes(filtered);
      return;
    }

    const baseList = postalCodes;
    if (text.trim() === '') {
      setFilteredPostalCodes(baseList);
      return;
    }
    const filtered = baseList.filter(
      (pc) =>
        pc.code?.toLowerCase().includes(text.toLowerCase()) ||
        pc.area?.toLowerCase().includes(text.toLowerCase())
    );
    setFilteredPostalCodes(filtered);
  };

  const handleAddPostalCode = async () => {
    if (!newPostalCode.trim() || !newArea.trim()) {
      Alert.alert('Error', 'Please enter both postal code and area');
      return;
    }

    try {
      const newPC = {
        code: newPostalCode.trim(),
        area: newArea.trim(),
        staff: [],
        isEnabled: true,
      };
      await createPostalCode(newPC, token, tenantId);
      setAddModalVisible(false);
      setNewPostalCode('');
      setNewArea('');
      fetchData();
      Alert.alert('Success', 'Postal code created successfully');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to create postal code');
    }
  };

  const toggleEditMode = () => {
    if (isStaff) return;
    setEditMode(!editMode);
    setSelectedPostalCodes([]);
  };

  const toggleSelectAll = () => {
    if (selectedPostalCodes.length === filteredPostalCodes.length) {
      setSelectedPostalCodes([]);
    } else {
      setSelectedPostalCodes(filteredPostalCodes.map(pc => pc.id));
    }
  };

  const toggleSelectPostalCode = (postalCodeId) => {
    if (selectedPostalCodes.includes(postalCodeId)) {
      setSelectedPostalCodes(selectedPostalCodes.filter(id => id !== postalCodeId));
    } else {
      setSelectedPostalCodes([...selectedPostalCodes, postalCodeId]);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedPostalCodes.length === 0) {
      Alert.alert('Error', 'Please select postal codes to delete');
      return;
    }

    Alert.alert(
      'Delete Postal Codes',
      `Are you sure you want to delete ${selectedPostalCodes.length} postal code(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(
                selectedPostalCodes.map(id => deletePostalCode(id, token, tenantId))
              );
              setSelectedPostalCodes([]);
              fetchData();
              Alert.alert('Success', 'Postal codes deleted successfully');
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete postal codes');
            }
          },
        },
      ]
    );
  };

  const handleToggleStatus = () => {
    if (selectedPostalCodes.length === 0) {
      Alert.alert('Error', 'Please select postal codes');
      return;
    }

    const selectedPostalCodeObjects = postalCodes.filter(pc => selectedPostalCodes.includes(pc.id));
    const hasActivePostalCode = selectedPostalCodeObjects.some(pc => pc.isEnabled !== false);
    const action = hasActivePostalCode ? 'Deactivate' : 'Activate';

    const options = [action, 'Cancel'];
    const cancelButtonIndex = 1;
    const destructiveButtonIndex = hasActivePostalCode ? 0 : undefined;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex,
          destructiveButtonIndex,
        },
        async (buttonIndex) => {
          if (buttonIndex === 0) {
            await updatePostalCodesStatus(!hasActivePostalCode);
          }
        }
      );
    } else {
      setActionSheetVisible(true);
    }
  };

  const updatePostalCodesStatus = async (newStatus) => {
    try {
      const updatedPostalCodes = postalCodes.map(pc => {
        if (selectedPostalCodes.includes(pc.id)) {
          return { ...pc, isEnabled: newStatus };
        }
        return pc;
      });

      const postalCodesToUpdate = updatedPostalCodes.filter(pc => selectedPostalCodes.includes(pc.id));
      await updatePostalCodes(postalCodesToUpdate, token, tenantId);

      setSelectedPostalCodes([]);
      fetchData();
      Alert.alert('Success', `Postal codes ${newStatus ? 'activated' : 'deactivated'} successfully`);
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update postal codes');
    }
  };

  const getStaffNames = (staffIds) => {
    if (!staffIds || staffIds.length === 0) return 'No staff assigned';
    const staffNames = staffIds
      .map((id) => {
        const staff = staffList.find((s) => s.id === id);
        return staff?.name;
      })
      .filter(Boolean);
    return staffNames.length > 0 ? staffNames.join(', ') : 'No staff assigned';
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderPostalCodeCard = ({ item }) => {
    const isActive = item.isEnabled !== false;
    const isSelected = selectedPostalCodes.includes(item.id);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => {
          if (isStaff) return;
          if (editMode) {
            toggleSelectPostalCode(item.id);
            return;
          }
          navigation.navigate('EditPostalCode', {
            postalCode: item,
            onSaved: () => fetchData(),
          });
        }}
        activeOpacity={editMode ? 0.7 : 1}
       testID={`postalcodescreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.cardLeft}>
          {editMode ? (
            <View style={styles.selectionCircle}>
              {isSelected ? (
                <Ionicons name="checkmark-circle" size={24} color="#03A9F4" />
              ) : (
                <View style={styles.emptyCircle} />
              )}
            </View>
          ) : (
            <View style={styles.iconContainer}>
              <Ionicons name="location-outline" size={24} color="#03A9F4" />
            </View>
          )}
          <View style={styles.postalCodeInfo}>
            <Text style={styles.postalCodeText}>
              {item.code} - {item.area}
            </Text>
            <Text style={styles.staffText} numberOfLines={2}>
              {getStaffNames(item.staff)}
            </Text>
          </View>
        </View>
        {!editMode && !isStaff && (
          <View style={[styles.statusBadge, isActive ? styles.activeBadge : styles.inactiveBadge]}>
            <Text style={styles.statusText}>{isActive ? 'Active' : 'Inactive'}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Error: {error}</Text>
      </View>
    );
  }

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.headerSpacer} />

        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search postal codes"
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={handleSearch}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')} testID="postalcodescreen-touchableopacity-2-btn">
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
          {!isStaff && (
            <View style={styles.headerButtons}>
              <TouchableOpacity style={styles.editButton} onPress={toggleEditMode} testID="postalcodescreen-touchableopacity-3-btn">
                <Ionicons name={editMode ? 'close' : 'create-outline'} size={24} color="#03A9F4" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() =>
                  navigation.navigate('EditPostalCode', {
                    postalCode: null,
                    onSaved: () => fetchData(),
                  })
                }
               testID="postalcodescreen-touchableopacity-4-btn">
                <Ionicons name="add" size={26} color="#03A9F4" />
              </TouchableOpacity>
            </View>
          )}
        </View>

        {editMode && !isStaff && (
          <View style={styles.selectionBar}>
            <TouchableOpacity style={styles.selectAllButton} onPress={toggleSelectAll} testID="postalcodescreen-touchableopacity-5-btn">
              <Text style={styles.selectAllText}>
                {selectedPostalCodes.length === filteredPostalCodes.length ? 'Deselect All' : 'Select All Postal Codes'}
              </Text>
            </TouchableOpacity>
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.actionButton} onPress={handleDeleteSelected} testID="postalcodescreen-touchableopacity-6-btn">
                <Ionicons name="trash-outline" size={22} color="#F44336" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={handleToggleStatus} testID="postalcodescreen-touchableopacity-7-btn">
                <Ionicons name="ellipsis-horizontal" size={22} color="#03A9F4" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {filteredPostalCodes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="location-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Postal Codes Found</Text>
          </View>
        ) : (
          <FlatList
            data={filteredPostalCodes}
            renderItem={renderPostalCodeCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>

      {/* Add Postal Code Modal */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setAddModalVisible(false)}
           testID="postalcodescreen-touchableopacity-8-btn"/>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Postal Code</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)} testID="postalcodescreen-touchableopacity-9-btn">
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Postal code (e.g., 10001)"
              placeholderTextColor="#999"
              value={newPostalCode}
              onChangeText={setNewPostalCode}
              keyboardType="default"
            />

            <TextInput
              style={styles.input}
              placeholder="Area name"
              placeholderTextColor="#999"
              value={newArea}
              onChangeText={setNewArea}
            />

            <TouchableOpacity style={styles.submitButton} onPress={handleAddPostalCode} testID="postalcodescreen-touchableopacity-10-btn">
              <Text style={styles.submitButtonText}>Add Postal Code</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Action Sheet for Android */}
      {Platform.OS === 'android' && !isStaff && (
        <Modal
          visible={actionSheetVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setActionSheetVisible(false)}
        >
          <View style={styles.modalContainer}>
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setActionSheetVisible(false)}
             testID="postalcodescreen-touchableopacity-11-btn"/>
            <View style={styles.actionSheetModal}>
              {(() => {
                const selectedPostalCodeObjects = postalCodes.filter(pc => selectedPostalCodes.includes(pc.id));
                const hasActivePostalCode = selectedPostalCodeObjects.some(pc => pc.isEnabled !== false);
                const action = hasActivePostalCode ? 'Deactivate' : 'Activate';

                return (
                  <>
                    <TouchableOpacity
                      style={styles.actionSheetOption}
                      onPress={async () => {
                        setActionSheetVisible(false);
                        await updatePostalCodesStatus(!hasActivePostalCode);
                      }}
                     testID="postalcodescreen-touchableopacity-12-btn">
                      <Text style={[styles.actionSheetText, hasActivePostalCode && styles.destructiveText]}>
                        {action}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionSheetOption}
                      onPress={() => setActionSheetVisible(false)}
                     testID="postalcodescreen-touchableopacity-13-btn">
                      <Text style={styles.actionSheetText}>Cancel</Text>
                    </TouchableOpacity>
                  </>
                );
              })()}
            </View>
          </View>
        </Modal>
      )}
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  container: {
    flex: 1,
  },
  headerSpacer: {
    height: 100,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    alignItems: 'center',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  editButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  selectionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  selectAllButton: {
    flex: 1,
  },
  selectAllText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    marginLeft: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  selectionCircle: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  emptyCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#CCC',
  },
  postalCodeInfo: {
    flex: 1,
  },
  postalCodeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  staffText: {
    fontSize: 13,
    color: '#666',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: '#4CAF50',
  },
  inactiveBadge: {
    backgroundColor: '#F44336',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#fff',
    marginTop: 16,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#333',
    marginBottom: 12,
  },
  submitButton: {
    backgroundColor: '#66CC33',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  actionSheetModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
  },
  actionSheetOption: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  actionSheetText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  destructiveText: {
    color: '#F44336',
  },
});

export default PostalCodeScreen;
