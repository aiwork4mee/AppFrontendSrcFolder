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
import { useSelector } from 'react-redux';
import { getCustomerPayments } from '../api/appointyClient';
import {
  formatDateTime,
  getCustomerId,
  getCustomerName,
  getNextUrl,
  getPagedResults,
  getPaymentAmount,
  getPaymentDate,
  getPaymentMode,
  getPaymentType,
  normalizeDate,
} from './customerProfileUtils';

const CustomerPaymentsScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [payments, setPayments] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadPayments = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer payments are unavailable.');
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
      const response = await getCustomerPayments(customerId, token, tenantId, {
        offset: 0,
        limit: 100,
        nextUrl: activeNextUrl,
      });

      const incoming = getPagedResults(response).sort((a, b) => {
        const dateA = normalizeDate(getPaymentDate(a));
        const dateB = normalizeDate(getPaymentDate(b));
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });

      if (reset || !activeNextUrl) {
        setPayments(incoming);
      } else {
        setPayments((prev) => [...prev, ...incoming]);
      }
      const updatedNextUrl = getNextUrl(response);
      setNextUrl(updatedNextUrl);
      nextUrlRef.current = updatedNextUrl;
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer payments:', loadError);
      setError('Unable to load customer payments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [customerId, tenantId, token]);

  useEffect(() => {
    loadPayments({ reset: true });
  }, [loadPayments]);

  const renderItem = ({ item, index }) => (
    <View key={`payment-${index}`} style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.amountText}>{currencySymbol}{getPaymentAmount(item)}</Text>
        <Text style={styles.dateText}>{formatDateTime(getPaymentDate(item))}</Text>
      </View>
      <Text style={styles.metaText}>Type: {getPaymentType(item) || '-'}</Text>
      <Text style={styles.metaText}>Mode: {getPaymentMode(item) || '-'}</Text>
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
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadPayments({ reset: true })} testID="customerpaymentsscreen-touchableopacity-1-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={payments}
        keyExtractor={(item, index) => String(getPaymentDate(item) || index)}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPayments({ reset: true })} />}
        ListEmptyComponent={<Text style={styles.emptyText}>No payments found.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadPayments()}
              disabled={loadingMore}
             testID="customerpaymentsscreen-touchableopacity-2-btn">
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
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    alignItems: 'center',
  },
  amountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#212121',
  },
  dateText: {
    fontSize: 11,
    color: '#777',
  },
  metaText: {
    fontSize: 12,
    color: '#5A5A5A',
    marginTop: 2,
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

export default CustomerPaymentsScreen;
