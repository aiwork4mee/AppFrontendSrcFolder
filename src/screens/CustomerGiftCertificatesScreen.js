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
import { getCustomerGiftCertificates } from '../api/appointyClient';
import {
  formatDate,
  getCustomerId,
  getCustomerName,
  getGiftBalance,
  getGiftCode,
  getGiftPurchaseDate,
  getGiftRecipient,
  getGiftRecipientEmail,
  getGiftSellingPrice,
  getGiftStatusLabel,
  getNextUrl,
  getPagedResults,
} from './customerProfileUtils';

const CustomerGiftCertificatesScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [certificates, setCertificates] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadCertificates = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer gift certificates are unavailable.');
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
      const response = await getCustomerGiftCertificates(customerId, token, tenantId, {
        offset: 0,
        limit: 20,
        nextUrl: activeNextUrl,
      });

      const incoming = getPagedResults(response);

      if (reset || !activeNextUrl) {
        setCertificates(incoming);
      } else {
        setCertificates((prev) => [...prev, ...incoming]);
      }
      const updatedNextUrl = getNextUrl(response);
      setNextUrl(updatedNextUrl);
      nextUrlRef.current = updatedNextUrl;
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer gift certificates:', loadError);
      setError('Unable to load customer gift certificates.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [customerId, tenantId, token]);

  useEffect(() => {
    loadCertificates({ reset: true });
  }, [loadCertificates]);

  const renderItem = ({ item, index }) => (
    <View key={`gift-${index}`} style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.codeText}>{getGiftCode(item) || '-'}</Text>
        <Text style={styles.statusText}>{getGiftStatusLabel(item)}</Text>
      </View>
      <Text style={styles.metaText}>Amount: {currencySymbol}{getGiftSellingPrice(item)}</Text>
      <Text style={styles.metaText}>Balance: {currencySymbol}{getGiftBalance(item)}</Text>
      <Text style={styles.metaText}>Purchased: {formatDate(getGiftPurchaseDate(item))}</Text>
      {getGiftRecipient(item) ? (
        <Text style={styles.metaText}>
          Recipient: {getGiftRecipient(item)}
          {getGiftRecipientEmail(item) ? ` (${getGiftRecipientEmail(item)})` : ''}
        </Text>
      ) : null}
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
        <TouchableOpacity style={styles.retryButton} onPress={() => loadCertificates({ reset: true })} testID="customergiftcertificatesscreen-touchableopacity-1-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={certificates}
        keyExtractor={(item, index) => String(getGiftCode(item) || index)}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadCertificates({ reset: true })} />
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No gift certificates found.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadCertificates()}
              disabled={loadingMore}
             testID="customergiftcertificatesscreen-touchableopacity-2-btn">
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
  },
  codeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222',
  },
  statusText: {
    fontSize: 12,
    color: '#03A9F4',
    fontWeight: '600',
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

export default CustomerGiftCertificatesScreen;
