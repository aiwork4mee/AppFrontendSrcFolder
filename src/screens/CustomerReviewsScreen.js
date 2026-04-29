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
import { getCustomerReviews } from '../api/appointyClient';
import {
  formatDateTime,
  getCustomerId,
  getCustomerName,
  getNextUrl,
  getPagedResults,
  getReviewComment,
  getReviewDate,
  getReviewRating,
  getReviewRatingLabel,
  getReviewReply,
  normalizeDate,
} from './customerProfileUtils';

const CustomerReviewsScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [reviews, setReviews] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const nextUrlRef = useRef(null);

  useEffect(() => {
    nextUrlRef.current = nextUrl;
  }, [nextUrl]);

  const loadReviews = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer reviews are unavailable.');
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
      const response = await getCustomerReviews(customerId, token, tenantId, {
        offset: 0,
        limit: 20,
        nextUrl: activeNextUrl,
      });

      const incoming = getPagedResults(response).sort((a, b) => {
        const dateA = normalizeDate(getReviewDate(a));
        const dateB = normalizeDate(getReviewDate(b));
        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });

      if (reset || !activeNextUrl) {
        setReviews(incoming);
      } else {
        setReviews((prev) => [...prev, ...incoming]);
      }

      const updatedNextUrl = getNextUrl(response);
      setNextUrl(updatedNextUrl);
      nextUrlRef.current = updatedNextUrl;
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer reviews:', loadError);
      setError('Unable to load customer reviews.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [customerId, tenantId, token]);

  useEffect(() => {
    loadReviews({ reset: true });
  }, [loadReviews]);

  const renderItem = ({ item, index }) => {
    const rating = getReviewRating(item);
    const ratingLabel = getReviewRatingLabel(rating);
    const reply = getReviewReply(item);
    return (
      <View key={`review-${index}`} style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.ratingBadge}>{ratingLabel}</Text>
          <Text style={styles.dateText}>{formatDateTime(getReviewDate(item))}</Text>
        </View>
        <Text style={styles.commentText}>{getReviewComment(item) || '-'}</Text>
        {reply ? <Text style={styles.replyText}>Reply: {reply}</Text> : null}
      </View>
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
        <TouchableOpacity style={styles.retryButton} onPress={() => loadReviews({ reset: true })} testID="customerreviewsscreen-touchableopacity-1-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={reviews}
        keyExtractor={(item, index) => String(getReviewDate(item) || index)}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadReviews({ reset: true })} />}
        ListEmptyComponent={<Text style={styles.emptyText}>Customer has no review.</Text>}
        ListFooterComponent={
          nextUrl ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadReviews()}
              disabled={loadingMore}
             testID="customerreviewsscreen-touchableopacity-2-btn">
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
    marginBottom: 6,
    alignItems: 'center',
  },
  ratingBadge: {
    fontSize: 11,
    color: '#fff',
    backgroundColor: '#03A9F4',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
    fontWeight: '700',
  },
  dateText: {
    fontSize: 11,
    color: '#777',
  },
  commentText: {
    fontSize: 13,
    color: '#242424',
    lineHeight: 19,
  },
  replyText: {
    marginTop: 8,
    fontSize: 12,
    color: '#4D4D4D',
    fontStyle: 'italic',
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

export default CustomerReviewsScreen;
