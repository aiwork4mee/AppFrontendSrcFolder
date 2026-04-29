import React, { useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { fetchServices } from '../store/createAppointmentSlice';
import { resolveServiceColor } from '../utils/serviceColor';

const getServiceImage = (service) =>
  service?.image?.cover ||
  service?.image?.Cover ||
  service?.Image?.cover ||
  service?.Image?.Cover ||
  service?.cover ||
  service?.Cover ||
  '';

const getServiceInitial = (service) => {
  const title = service?.title || service?.Name || 'S';
  const normalized = String(title).trim().replace(/[^a-zA-Z0-9]+/g, '');
  if (!normalized) return 'SV';
  return normalized.slice(0, 2).toUpperCase();
};

const SelectServiceScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { services } = useSelector((s) => s.createAppointment);
  const { currencySymbol } = useSelector((state) => state.business);

  useEffect(() => {
    if (!services || services.length === 0) dispatch(fetchServices());
  }, [dispatch]);

  const renderItem = ({ item }) => (
    <TouchableOpacity style={styles.row} onPress={() => {
      navigation.popTo('CreateAppointment', { selectedService: item });
    }}
     testID={`selectservicescreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
      <View style={[styles.avatar, { backgroundColor: resolveServiceColor(item) }]}>
        {getServiceImage(item) ? (
          <Image source={{ uri: getServiceImage(item) }} style={styles.avatarImage} />
        ) : (
          <Text style={styles.avatarText}>{getServiceInitial(item)}</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title}>{item.title || item.Name}</Text>
        <Text style={styles.subtitle}>Duration: {item.durationInMinutes || item.DurationInMinutes || item.duration || 0}m</Text>
      </View>
      <Text style={styles.price}>Price: {currencySymbol} {item.price || item.Price || 0}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList data={services} keyExtractor={(s, i) => String(s.id || s.Id || i)} renderItem={renderItem} />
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
  price: { fontSize: 12, color: '#999' },
});

export default SelectServiceScreen;
