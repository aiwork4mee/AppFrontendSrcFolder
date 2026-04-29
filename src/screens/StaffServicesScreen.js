import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, ImageBackground, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { getServices } from '../api/appointyClient';
import { resolveServiceColor } from '../utils/serviceColor';

const StaffServicesScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { currencySymbol } = useSelector((state) => state.business);

  const assignedServiceIds = route.params?.assignedServiceIds || [];
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchServicesData();
  }, [dispatch]);

  const fetchServicesData = async () => {
    try {
      setLoading(true);
      const allServices = await getServices(token, tenantId);
      // Filter only assigned services
      const assigned = allServices.filter(s => assignedServiceIds.includes(s.id));
      setServices(assigned);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
         <Ionicons name="cut-outline" size={24} color={resolveServiceColor(item)} />
      </View>
      <View style={styles.info}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.duration}>{item.durationInMinutes} mins</Text>
      </View>
      <Text style={styles.price}>{currencySymbol}{item.price}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
       <View style={styles.overlay} />
       <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
         <View style={styles.header}>
           <TouchableOpacity onPress={() => navigation.goBack()} testID="staffservicesscreen-touchableopacity-1-btn">
             <Ionicons name="chevron-back" size={28} color="#fff" />
           </TouchableOpacity>
           <Text style={styles.headerTitle}>My Services</Text>
           <View style={{width: 28}} />
         </View>
         
         <FlatList
           data={services}
           keyExtractor={(item) => item.id.toString()}
           renderItem={renderItem}
           contentContainerStyle={styles.list}
           ListEmptyComponent={
             <Text style={styles.emptyText}>No services assigned.</Text>
           }
         />
       </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  info: { flex: 1 },
  title: { fontSize: 16, fontWeight: '500', color: '#333' },
  duration: { fontSize: 13, color: '#666', marginTop: 2 },
  price: { fontSize: 16, fontWeight: '600', color: '#333' },
  emptyText: { color: '#fff', textAlign: 'center', marginTop: 50, fontSize: 16 }
});

export default StaffServicesScreen;
