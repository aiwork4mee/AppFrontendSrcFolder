import React, { useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchStaff } from '../store/createAppointmentSlice';

const getInitials = (name) => {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

const SelectStaffScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { staff } = useSelector((s) => s.createAppointment);
  const fromScreen = route.params?.fromScreen || 'CreateAppointment';

  useEffect(() => {
    if (!staff || staff.length === 0) dispatch(fetchStaff());
  }, [dispatch]);

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => {
        // Use popTo for both flows to maintain proper navigation stack
        if (fromScreen === 'RescheduleAppointment') {
          // For rescheduling, pop back to existing RescheduleAppointment screen
          navigation.popTo('RescheduleAppointment', {
            selectedStaff: item,
            orderId: route.params?.orderId,
            appointment: route.params?.currentAppointment
          });
        } else {
          // For creating appointment, pop back to CreateAppointment
          navigation.popTo('CreateAppointment', { selectedStaff: item });
        }
      }}
     testID={`selectstaffscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
      <View style={styles.avatar}>
        {item.profilePicture ? (
          <Image source={{ uri: item.profilePicture }} style={styles.avatarImage} />
        ) : (
          <Text style={styles.avatarText}>{getInitials(item.name || 'S')}</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title}>{item.name}</Text>
         <Text style={styles.subtitle}>Email: {item.email}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList data={staff} keyExtractor={(s, i) => String(s.id || s.Id || i)} renderItem={renderItem} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: '#eee' },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#03A9F4', alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' },
  avatarImage: { width: 32, height: 32 },
  avatarText: { color: '#fff', fontWeight: '700' },
  info: { flex: 1 },
  title: { fontSize: 16, color: '#111' },
  subtitle: { fontSize: 12, color: '#666', marginTop: 2 },
});

export default SelectStaffScreen;
