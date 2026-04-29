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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getServices } from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { resolveServiceColor } from '../utils/serviceColor';

const getServiceImage = (service) =>
  service?.image?.cover ||
  service?.image?.Cover ||
  service?.Image?.cover ||
  service?.Image?.Cover ||
  service?.cover ||
  service?.Cover ||
  '';

const getServiceInitials = (service) => {
  const title = service?.title || service?.Name || 'SV';
  const normalized = String(title).trim().replace(/[^a-zA-Z0-9]+/g, '');
  if (!normalized) return 'SV';
  return normalized.slice(0, 2).toUpperCase();
};

const ServiceManagementScreen = () => {
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [services, setServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchServices();
  }, [dispatch]);

  const fetchServices = async () => {
    try {
      setLoading(true);
      const data = await getServices(token, tenantId);
      setServices(data || []);
      setFilteredServices(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchText(text);
    if (text.trim() === '') {
      setFilteredServices(services);
    } else {
      const filtered = services.filter((s) =>
        s.title?.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredServices(filtered);
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const formatDuration = (minutes) => {
    if (!minutes) return 'N/A';
    return `${minutes}m`;
  };

  const formatPrice = (price) => {
    if (!price && price !== 0) return 'Free';
    return `$${price.toFixed(2)}`;
  };

  const renderServiceCard = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardLeft}>
        <View>
          <View style={[styles.serviceImage, { backgroundColor: resolveServiceColor(item) }]}>
            {getServiceImage(item) ? (
              <Image source={{ uri: getServiceImage(item) }} style={styles.serviceImagePic} />
            ) : (
              <Text style={styles.serviceInitials}>{getServiceInitials(item)}</Text>
            )}
          </View>
          {item.isHiddenFromAdmin && (
            <View style={styles.suspendedBadge}>
              <Text style={styles.suspendedText}>Suspended</Text>
            </View>
          )}
        </View>
        <View style={styles.serviceInfo}>
          <Text style={styles.serviceName}>{item.title || 'Unknown'}</Text>
          <Text style={styles.detailText}>Duration: {formatDuration(item.durationInMinutes)}</Text>
        </View>
      </View>
      <View style={styles.cardRight}>
        <Text style={styles.priceLabel}>Price:</Text>
        <Text style={styles.priceValue}>{formatPrice(item.price)}</Text>
      </View>
    </View>
  );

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
              placeholder="Search services by name"
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={handleSearch}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')} testID="servicemanagementscreen-touchableopacity-1-btn">
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={fetchServices} testID="servicemanagementscreen-touchableopacity-2-btn">
            <Ionicons name="refresh" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        {filteredServices.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="list-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Services Found</Text>
          </View>
        ) : (
          <FlatList
            data={filteredServices}
            renderItem={renderServiceCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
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
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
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
  serviceImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  serviceImagePic: {
    width: 48,
    height: 48,
  },
  serviceInitials: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 13,
    color: '#666',
  },
  cardRight: {
    alignItems: 'flex-end',
    marginLeft: 12,
  },
  priceLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  suspendedBadge: {
    backgroundColor: '#F44336',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'center',
    marginTop: 4,
  },
  suspendedText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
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

export default ServiceManagementScreen;
