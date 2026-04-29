import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, TextInput, Image } from 'react-native';
import { useSelector } from 'react-redux';
import { useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { searchCustomers, updateAppointmentCustomer } from '../api/appointyClient';
import { isStaffRole } from '../utils/roles';

const SelectCustomerScreen = ({ navigation }) => {
  const route = useRoute();
  const { token, tenantId, user } = useSelector((s) => s.auth);
  const [updating, setUpdating] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [remoteCustomers, setRemoteCustomers] = useState([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [searchRefreshKey, setSearchRefreshKey] = useState(0);
  const [showTooManyCustomersHint, setShowTooManyCustomersHint] = useState(false);
  
  // Check if we're updating an existing appointment
  const { orderId, previousSelections } = route.params || {};
  const isStaff = isStaffRole(user?.role);

  useEffect(() => {
    // Handle newCustomer from AddCustomerScreen - only for CreateAppointment flow
    // (AppointmentDetail flow is now handled directly in AddCustomerScreen)
    if (route.params?.newCustomer && previousSelections && !orderId) {
      // Automatically select the new customer and navigate back with all selections
      navigation.popTo('CreateAppointment', {
        selectedCustomer: route.params.newCustomer,
        // Restore all previous selections
        ...(previousSelections?.selectedService && { selectedService: previousSelections.selectedService }),
        ...(previousSelections?.selectedStaff && { selectedStaff: previousSelections.selectedStaff }),
        ...(previousSelections?.date && { date: previousSelections.date }),
        ...(previousSelections?.time && { time: previousSelections.time })
      });
    }
  }, [route.params?.newCustomer]);

  useEffect(() => {
    const q = searchText.trim();
    if (!q) {
      setRemoteCustomers([]);
      setShowTooManyCustomersHint(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        setRemoteLoading(true);
        const res = await searchCustomers(token, tenantId, q, { offset: 0, limit: 100 });
        const list = Array.isArray(res) ? res : (res?.results || []);
        const totalCount = Array.isArray(res) ? list.length : Number(res?.totalRecord ?? list.length);
        const sorted = [...list].sort((a, b) => {
          const nameA = ([a.firstName, a.lastName].filter(Boolean).join(' ') || a.userName || '').toLowerCase();
          const nameB = ([b.firstName, b.lastName].filter(Boolean).join(' ') || b.userName || '').toLowerCase();
          return nameA.localeCompare(nameB);
        });
        if (!cancelled) {
          setRemoteCustomers(sorted);
          setShowTooManyCustomersHint(totalCount >= 100);
        }
      } catch (_e) {
        if (!cancelled) {
          setRemoteCustomers([]);
          setShowTooManyCustomersHint(false);
        }
      } finally {
        if (!cancelled) setRemoteLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [searchText, tenantId, token, searchRefreshKey]);

  const handleCustomerSelect = async (customer) => {
    if (orderId) {
      // We're updating an existing appointment
      try {
        setUpdating(true);
        await updateAppointmentCustomer(orderId, customer.id, token, tenantId);
        
        // Navigate back to AppointmentDetail to show updated customer
        navigation.popTo('AppointmentDetail', { orderId, refresh: true });
      } catch (error) {
        Alert.alert('Error', 'Failed to update customer. Please try again.');
        console.error('Failed to update appointment customer:', error);
      } finally {
        setUpdating(false);
      }
    } else {
      // We're creating a new appointment - preserve all previous selections
      navigation.popTo('CreateAppointment', { 
        selectedCustomer: customer,
        // Restore all previous selections
        ...(previousSelections?.selectedService && { selectedService: previousSelections.selectedService }),
        ...(previousSelections?.selectedStaff && { selectedStaff: previousSelections.selectedStaff }),
        ...(previousSelections?.date && { date: previousSelections.date }),
        ...(previousSelections?.time && { time: previousSelections.time })
      });
    }
  };

  const handleAddCustomer = () => {
    if (orderId) {
      navigation.navigate('AddCustomer', { returnTo: 'SelectCustomer', orderId });
    } else {
      navigation.navigate('AddCustomer', { 
        returnTo: 'CreateAppointment',
        previousSelections // Pass previous selections to AddCustomer
      });
    }
  };

  const handleViewCustomerProfile = (customer) => {
    if (isStaff) return;
    const customerId = customer?.id || customer?.Id;
    if (!customerId || customerId === 1) return;
    navigation.navigate('CustomerProfile', {
      customerId,
      customer,
    });
  };

  const renderItem = ({ item }) => {
    const title = [item.firstName, item.lastName].filter(Boolean).join(' ') || item.userName || 'Customer';
    const profilePicture = item?.profilePicture;
    return (
      <TouchableOpacity
        style={[styles.row, updating && styles.disabledRow]}
        onPress={() => !updating && handleCustomerSelect(item)}
        disabled={updating}
       testID={`selectcustomerscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.avatar}>
          {profilePicture ? (
            <Image source={{ uri: profilePicture }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarText}>{(title || 'C').trim()[0]}</Text>
          )}
        </View>
        <View style={styles.info}>
          <Text style={styles.title}>{title}</Text>
           {item.userName ? <Text style={styles.subtitle}>{item.userName}</Text> : null}
        </View>
        {!isStaff && (
          <TouchableOpacity
            style={styles.infoButton}
            onPress={(event) => {
              event?.stopPropagation?.();
              handleViewCustomerProfile(item);
            }}
            disabled={updating}
           testID={`selectcustomerscreen-touchableopacity-2-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
            <Ionicons name="information-circle-outline" size={20} color="#03A9F4" />
          </TouchableOpacity>
        )}
        {updating && <ActivityIndicator size="small" color="#03A9F4" />}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search customers..."
            value={searchText}
            onChangeText={setSearchText}
          />
          {showTooManyCustomersHint ? (
            <Text style={styles.hintText}>Too Many Customers. Search via email instead</Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.addButtonTop} onPress={handleAddCustomer} testID="selectcustomerscreen-touchableopacity-3-btn">
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>
      
      <FlatList
        data={remoteCustomers}
        keyExtractor={(c, i) => String(c.id || i)}
        renderItem={renderItem}
        refreshing={remoteLoading}
        onRefresh={() => setSearchRefreshKey((prev) => prev + 1)}
        style={styles.list}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff' 
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchContainer: {
    flex: 1,
    marginRight: 12,
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  hintText: {
    marginTop: 8,
    color: '#E65100',
    fontSize: 12,
  },
  addButtonTop: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  list: {
    flex: 1,
  },
  row: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 16, 
    borderBottomWidth: 1, 
    borderColor: '#eee' 
  },
  disabledRow: { 
    opacity: 0.5 
  },
  avatar: { 
    width: 32, 
    height: 32, 
    borderRadius: 16, 
    backgroundColor: '#03A9F4', 
    alignItems: 'center', 
    justifyContent: 'center', 
    marginRight: 12,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: { 
    color: '#fff', 
    fontWeight: '700' 
  },
  info: { 
    flex: 1 
  },
  title: { 
    fontSize: 16, 
    color: '#111' 
  },
  subtitle: { 
    fontSize: 12, 
    color: '#666', 
    marginTop: 2 
  },
  infoButton: {
    marginLeft: 8,
    padding: 4,
  },
});

export default SelectCustomerScreen;
