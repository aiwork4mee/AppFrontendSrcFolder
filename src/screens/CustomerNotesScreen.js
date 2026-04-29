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
import { getCustomerNotes } from '../api/appointyClient';
import {
  formatDateTime,
  getCustomerId,
  getCustomerName,
  getNextUrl,
  getNoteDate,
  getNoteText,
  getPagedResults,
  normalizeDate,
} from './customerProfileUtils';

const CustomerNotesScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [notes, setNotes] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadNotes = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer notes are unavailable.');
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
      const response = await getCustomerNotes(customerId, token, tenantId, {
        offset: 0,
        limit: 20,
        nextUrl: activeNextUrl,
      });

      const incoming = getPagedResults(response).sort((a, b) => {
        const dateA = normalizeDate(getNoteDate(a));
        const dateB = normalizeDate(getNoteDate(b));
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });

      if (reset || !activeNextUrl) {
        setNotes(incoming);
      } else {
        setNotes((prev) => [...prev, ...incoming]);
      }

      const updatedNextUrl = getNextUrl(response);
      setNextUrl(updatedNextUrl);
      nextUrlRef.current = updatedNextUrl;
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer notes:', loadError);
      setError('Unable to load customer notes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [customerId, tenantId, token]);

  useEffect(() => {
    loadNotes({ reset: true });
  }, [loadNotes]);

  const renderItem = ({ item, index }) => (
    <View key={`note-${index}`} style={styles.card}>
      <Text style={styles.noteText}>{getNoteText(item) || '—'}</Text>
      <Text style={styles.noteDate}>{formatDateTime(getNoteDate(item))}</Text>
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
        <TouchableOpacity style={styles.retryButton} onPress={() => loadNotes({ reset: true })} testID="customernotesscreen-touchableopacity-1-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={notes}
        keyExtractor={(item, index) => String(getNoteDate(item) || index)}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadNotes({ reset: true })} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Customer has no notes.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadNotes()}
              disabled={loadingMore}
             testID="customernotesscreen-touchableopacity-2-btn">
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
  noteText: {
    fontSize: 13,
    color: '#222',
    lineHeight: 19,
  },
  noteDate: {
    marginTop: 8,
    fontSize: 11,
    color: '#888',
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

export default CustomerNotesScreen;
