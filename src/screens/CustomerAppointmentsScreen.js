import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { getCustomerAppointments } from '../api/appointyClient';
import {
  formatDateTime,
  getAppointmentOrderId,
  getAppointmentServiceName,
  getAppointmentStaffName,
  getAppointmentStart,
  getCustomerId,
  getCustomerName,
  getNextUrl,
  getPagedResults,
  normalizeDate,
  sanitizeText,
} from './customerProfileUtils';

const CustomerAppointmentsScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [appointments, setAppointments] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadAppointments = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer appointments are unavailable.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setError(null);

    if (reset) {
      setRefreshing(true);
      setNextUrl(null);
      nextUrlRef.current = null;
    }

    const activeNextUrl = reset ? null : nextUrlRef.current;

    if (!reset && activeNextUrl) {
      setLoadingMore(true);
    } else if (!reset) {
      setLoading(true);
    }

    try {
      const response = await getCustomerAppointments(customerId, token, tenantId, {
        offset: 0,
        limit: 20,
        type: 0,
        nextUrl: activeNextUrl,
      });

      const incoming = getPagedResults(response).sort((a, b) => {
        const dateA = normalizeDate(getAppointmentStart(a));
        const dateB = normalizeDate(getAppointmentStart(b));
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });

      if (reset || !activeNextUrl) {
        setAppointments(incoming);
      } else {
        setAppointments((prev) => [...prev, ...incoming]);
      }
      const updatedNextUrl = getNextUrl(response);
      setNextUrl(updatedNextUrl);
      nextUrlRef.current = updatedNextUrl;
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer appointments:', loadError);
      setError('Unable to load customer appointments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [customerId, tenantId, token]);

  useEffect(() => {
    loadAppointments({ reset: true });
  }, [loadAppointments]);

  const onPressAppointment = (item) => {
    const orderId = getAppointmentOrderId(item);
    if (!orderId) return;
    navigation.navigate('AppointmentDetail', {
      orderId,
      appointmentFromFeed: item,
    });
  };

  const renderItem = ({ item }) => {
    const orderId = getAppointmentOrderId(item);
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => onPressAppointment(item)}
        disabled={!orderId}
       testID={`customerappointmentsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.cardMain}>
          <Text style={styles.serviceText}>{sanitizeText(getAppointmentServiceName(item))}</Text>
          <Text style={styles.metaText}>{formatDateTime(getAppointmentStart(item))}</Text>
          <Text style={styles.metaText}>Staff: {sanitizeText(getAppointmentStaffName(item)) || '-'}</Text>
        </View>
        {orderId ? <Ionicons name="chevron-forward" size={18} color="#999" /> : null}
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
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadAppointments({ reset: true })} testID="customerappointmentsscreen-touchableopacity-2-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={appointments}
        keyExtractor={(item, index) => {
          const orderId = getAppointmentOrderId(item);
          const start = getAppointmentStart(item);
          return `${String(orderId || 'order')}-${String(start || 'start')}-${index}`;
        }}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadAppointments({ reset: true })} />
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No appointments found.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadAppointments()}
              disabled={loadingMore}
             testID="customerappointmentsscreen-touchableopacity-3-btn">
              {loadingMore ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.loadMoreText}>Load More</Text>
              )}
            </TouchableOpacity>
          ) : null
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F7F9',
    padding: 16,
  },
  listContent: {
    paddingBottom: 20,
  },
  customerName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E9E9E9',
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardMain: {
    flex: 1,
    paddingRight: 10,
  },
  serviceText: {
    fontSize: 14,
    color: '#1F1F1F',
    fontWeight: '600',
    marginBottom: 3,
  },
  metaText: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: '#F6F7F9',
  },
  emptyText: {
    marginTop: 10,
    fontSize: 13,
    color: '#7A7A7A',
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: '#03A9F4',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: {
    color: '#fff',
    fontWeight: '600',
  },
  loadMoreButton: {
    alignSelf: 'center',
    backgroundColor: '#03A9F4',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 110,
    alignItems: 'center',
    marginTop: 4,
  },
  loadMoreText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  disabledButton: {
    opacity: 0.75,
  },
});

export default CustomerAppointmentsScreen;
