import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, Image } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchCustomers } from '../store/createAppointmentSlice';
import { isStaffRole } from '../utils/roles';

const CustomersScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { customers, isLoading } = useSelector((s) => s.createAppointment);
  const { user } = useSelector((s) => s.auth);
  const [searchText, setSearchText] = useState('');
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const isStaffUser = isStaffRole(user?.role);

  useEffect(() => {
    if (!customers || customers.length === 0) dispatch(fetchCustomers({ fetchAll: true, progressive: true }));
  }, [dispatch]);

  useEffect(() => {
    if (customers) {
      const filtered = customers.filter(customer => {
        const name = [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.userName || '';
        return name.toLowerCase().includes(searchText.toLowerCase()) ||
               (customer.userName && customer.userName.toLowerCase().includes(searchText.toLowerCase()));
      });
      // Sort alphabetically by name
      const sorted = filtered.sort((a, b) => {
        const nameA = ([a.firstName, a.lastName].filter(Boolean).join(' ') || a.userName || '').toLowerCase();
        const nameB = ([b.firstName, b.lastName].filter(Boolean).join(' ') || b.userName || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
      setFilteredCustomers(sorted);
    }
  }, [customers, searchText]);

  const handleCustomerPress = (customer) => {
    if (isStaffUser) return;
    const customerId = customer?.id || customer?.Id;
    if (!customerId || customerId === 1) return;
    navigation.navigate('CustomerProfile', {
      customerId,
      customer,
    });
  };

  const handleAddCustomer = () => {
    navigation.navigate('AddCustomer', { returnTo: 'Customers' });
  };

  const renderItem = ({ item }) => {
    const title = [item.firstName, item.lastName].filter(Boolean).join(' ') || item.userName || 'Customer';
    const profilePicture = item?.profilePicture;
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => handleCustomerPress(item)}
       testID={`customersscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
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
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search customers..."
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>
      
      <FlatList
        data={filteredCustomers}
        keyExtractor={(c, i) => String(c.id || i)}
        renderItem={renderItem}
        refreshing={!!isLoading}
        onRefresh={() => dispatch(fetchCustomers({ fetchAll: true, progressive: true }))}
        style={styles.list}
      />
      
      <TouchableOpacity style={styles.addButtonBottom} onPress={handleAddCustomer} testID="customersscreen-touchableopacity-2-btn">
        <Text style={styles.addButtonText}>+</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#fff' 
  },
  searchContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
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
  addButtonBottom: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
});

export default CustomersScreen;
