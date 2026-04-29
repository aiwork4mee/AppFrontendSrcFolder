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
import {
  getResources,
  createResource,
  deleteResource,
  updateResources,
} from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const ResourceManagementScreen = () => {
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [resources, setResources] = useState([]);
  const [filteredResources, setFilteredResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newResourceName, setNewResourceName] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [selectedResources, setSelectedResources] = useState([]);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const resourcesData = await getResources(token, tenantId);
      setResources(resourcesData || []);
      setFilteredResources(resourcesData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchText(text);
    if (text.trim() === '') {
      setFilteredResources(resources);
    } else {
      const filtered = resources.filter((r) =>
        r.name?.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredResources(filtered);
    }
  };

  const handleAddResource = async () => {
    if (!newResourceName.trim()) {
      Alert.alert('Error', 'Please enter a resource name');
      return;
    }

    try {
      const newResource = {
        name: newResourceName.trim(),
        serviceIds: [],
        isEnabled: true,
      };
      await createResource(newResource, token, tenantId);
      setAddModalVisible(false);
      setNewResourceName('');
      fetchData();
      Alert.alert('Success', 'Resource created successfully');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to create resource');
    }
  };

  const toggleEditMode = () => {
    setEditMode(!editMode);
    setSelectedResources([]);
  };

  const toggleSelectAll = () => {
    if (selectedResources.length === filteredResources.length) {
      setSelectedResources([]);
    } else {
      setSelectedResources(filteredResources.map(r => r.id));
    }
  };

  const toggleSelectResource = (resourceId) => {
    if (selectedResources.includes(resourceId)) {
      setSelectedResources(selectedResources.filter(id => id !== resourceId));
    } else {
      setSelectedResources([...selectedResources, resourceId]);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedResources.length === 0) {
      Alert.alert('Error', 'Please select resources to delete');
      return;
    }

    Alert.alert(
      'Delete Resources',
      `Are you sure you want to delete ${selectedResources.length} resource(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(
                selectedResources.map(id => deleteResource(id, token, tenantId))
              );
              setSelectedResources([]);
              fetchData();
              Alert.alert('Success', 'Resources deleted successfully');
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete resources');
            }
          },
        },
      ]
    );
  };

  const handleToggleStatus = () => {
    if (selectedResources.length === 0) {
      Alert.alert('Error', 'Please select resources');
      return;
    }

    const selectedResourceObjects = resources.filter(r => selectedResources.includes(r.id));
    const hasActiveResource = selectedResourceObjects.some(r => r.isEnabled !== false);
    const action = hasActiveResource ? 'Deactivate' : 'Activate';

    const options = [action, 'Cancel'];
    const cancelButtonIndex = 1;
    const destructiveButtonIndex = hasActiveResource ? 0 : undefined;

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          cancelButtonIndex,
          destructiveButtonIndex,
        },
        async (buttonIndex) => {
          if (buttonIndex === 0) {
            await updateResourcesStatus(!hasActiveResource);
          }
        }
      );
    } else {
      setActionSheetVisible(true);
    }
  };

  const updateResourcesStatus = async (newStatus) => {
    try {
      const updatedResources = resources.map(r => {
        if (selectedResources.includes(r.id)) {
          return { ...r, isEnabled: newStatus };
        }
        return r;
      });

      const resourcesToUpdate = updatedResources.filter(r => selectedResources.includes(r.id));
      await updateResources(resourcesToUpdate, token, tenantId);

      setSelectedResources([]);
      fetchData();
      Alert.alert('Success', `Resources ${newStatus ? 'activated' : 'deactivated'} successfully`);
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update resources');
    }
  };

  const getServiceCount = (serviceIds) => {
    if (!serviceIds || serviceIds.length === 0) return 0;
    return serviceIds.length;
  };

  const getServiceText = (count) => {
    if (count === 0) return '0 Service Linked';
    if (count === 1) return '1 Service Linked';
    return `${count} Services Linked`;
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderResourceCard = ({ item }) => {
    const serviceCount = getServiceCount(item.serviceIds);
    const isActive = item.isEnabled !== false;
    const isSelected = selectedResources.includes(item.id);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => editMode && toggleSelectResource(item.id)}
        activeOpacity={editMode ? 0.7 : 1}
       testID={`resourcemanagementscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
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
              <Ionicons name="cube-outline" size={24} color="#03A9F4" />
            </View>
          )}
          <View style={styles.resourceInfo}>
            <Text style={styles.resourceName}>{item.name || 'Unknown'}</Text>
            <View style={styles.servicesRow}>
              <Ionicons name="link-outline" size={14} color="#666" style={styles.linkIcon} />
              <Text style={styles.servicesText}>
                {getServiceText(serviceCount)}
              </Text>
            </View>
          </View>
        </View>
        {!editMode && (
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
              placeholder="Search resources"
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={handleSearch}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')} testID="resourcemanagementscreen-touchableopacity-2-btn">
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.editButton}
            onPress={toggleEditMode}
           testID="resourcemanagementscreen-touchableopacity-3-btn">
            <Ionicons name="create-outline" size={24} color="#03A9F4" />
          </TouchableOpacity>
        </View>

        {editMode && (
          <View style={styles.selectionBar}>
            <TouchableOpacity style={styles.selectAllButton} onPress={toggleSelectAll} testID="resourcemanagementscreen-touchableopacity-4-btn">
              <Text style={styles.selectAllText}>
                {selectedResources.length === filteredResources.length ? 'Deselect All' : 'Select All Resources'}
              </Text>
            </TouchableOpacity>
            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.actionButton} onPress={handleDeleteSelected} testID="resourcemanagementscreen-touchableopacity-5-btn">
                <Ionicons name="trash-outline" size={22} color="#F44336" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton} onPress={handleToggleStatus} testID="resourcemanagementscreen-touchableopacity-6-btn">
                <Ionicons name="ellipsis-horizontal" size={22} color="#03A9F4" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {filteredResources.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="cube-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Resources Found</Text>
          </View>
        ) : (
          <FlatList
            data={filteredResources}
            renderItem={renderResourceCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>

      {/* Add Resource Modal */}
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
           testID="resourcemanagementscreen-touchableopacity-7-btn"/>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Resource</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)} testID="resourcemanagementscreen-touchableopacity-8-btn">
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Resource name (e.g., Meeting Room A)"
              placeholderTextColor="#999"
              value={newResourceName}
              onChangeText={setNewResourceName}
              autoFocus
            />

            <TouchableOpacity style={styles.submitButton} onPress={handleAddResource} testID="resourcemanagementscreen-touchableopacity-9-btn">
              <Text style={styles.submitButtonText}>Add Resource</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Action Sheet for Android */}
      {Platform.OS === 'android' && (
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
             testID="resourcemanagementscreen-touchableopacity-10-btn"/>
            <View style={styles.actionSheetModal}>
              {(() => {
                const selectedResourceObjects = resources.filter(r => selectedResources.includes(r.id));
                const hasActiveResource = selectedResourceObjects.some(r => r.isEnabled !== false);
                const action = hasActiveResource ? 'Deactivate' : 'Activate';

                return (
                  <>
                    <TouchableOpacity
                      style={styles.actionSheetOption}
                      onPress={async () => {
                        setActionSheetVisible(false);
                        await updateResourcesStatus(!hasActiveResource);
                      }}
                     testID="resourcemanagementscreen-touchableopacity-11-btn">
                      <Text style={[styles.actionSheetText, hasActiveResource && styles.destructiveText]}>
                        {action}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionSheetOption}
                      onPress={() => setActionSheetVisible(false)}
                     testID="resourcemanagementscreen-touchableopacity-12-btn">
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
  resourceInfo: {
    flex: 1,
  },
  resourceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  servicesRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkIcon: {
    marginRight: 4,
  },
  servicesText: {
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
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: '#66CC33',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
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

export default ResourceManagementScreen;
