import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ImageBackground,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  getAddOns,
  updateAddOn,
  createAddOn,
  deleteAddOn,
} from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const AddOnsScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [addOns, setAddOns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const addOnsData = await getAddOns(token, tenantId);
      setAddOns(addOnsData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAddOn = (addOn) => {
    Alert.alert(
      'Delete Add-On',
      `Are you sure you want to delete "${addOn.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAddOn(addOn.id, token, tenantId);
              setAddOns(addOns.filter(a => a.id !== addOn.id));
              Alert.alert('Success', 'Add-on deleted successfully');
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete add-on');
            }
          },
        },
      ]
    );
  };

  const handleAddAddOn = () => {
    navigation.navigate('AddAddOn', {
      editMode: false,
      onSave: handleSaveAddOn,
    });
  };

  const handleEditAddOn = (addOn) => {
    navigation.navigate('AddAddOn', {
      editMode: true,
      addOn: addOn,
      onSave: handleSaveAddOn,
    });
  };

  const handleSaveAddOn = async (addOnData, isEdit) => {
    try {
      if (isEdit) {
        await updateAddOn(addOnData.id, addOnData, token, tenantId);
        setAddOns(addOns.map(a => a.id === addOnData.id ? addOnData : a));
        Alert.alert('Success', 'Add-on updated successfully');
      } else {
        await createAddOn(addOnData, token, tenantId);
        await fetchData();
        Alert.alert('Success', 'Add-on created successfully');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save add-on');
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderAddOnCard = ({ item }) => {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => handleEditAddOn(item)}
        activeOpacity={0.7}
       testID={`addonsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.cardContent}>
          <Text style={styles.addOnName}>{item.title || 'Unknown'}</Text>
        </View>
        <TouchableOpacity onPress={() => handleDeleteAddOn(item)} testID={`addonsscreen-touchableopacity-2-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
          <Ionicons name="trash-outline" size={22} color="#F44336" />
        </TouchableOpacity>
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

        {addOns.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="add-circle-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Add-Ons Found</Text>
          </View>
        ) : (
          <FlatList
            data={addOns}
            renderItem={renderAddOnCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <TouchableOpacity style={styles.fab} onPress={handleAddAddOn} testID="addonsscreen-touchableopacity-3-btn">
          <Ionicons name="add" size={32} color="#fff" />
        </TouchableOpacity>
      </SafeAreaView>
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
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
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
  cardContent: {
    flex: 1,
  },
  addOnName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#66CC33',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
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
});

export default AddOnsScreen;
