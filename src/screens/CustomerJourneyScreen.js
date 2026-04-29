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
import { getCustomerJourneyBatch } from '../api/appointyClient';
import {
  formatDateTime,
  getAppointmentCancelled,
  getAppointmentJourneyDate,
  getAppointmentServiceName,
  getAppointmentStaffName,
  getCustomerId,
  getCustomerName,
  getGiftBalance,
  getGiftRecipient,
  getGiftRecipientEmail,
  getGiftPurchaseDate,
  getPagedResults,
  getPaymentAmount,
  getPaymentDate,
  getPaymentMode,
  getPaymentType,
  getReviewComment,
  getReviewDate,
  getReviewRating,
  getReviewRatingLabel,
  normalizeDate,
  sanitizeText,
  toISODate,
} from './customerProfileUtils';

const addMonths = (date, months) => {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const getJourneyRange = (pageIndex, previousStartDate = null) => {
  if (pageIndex === 0 || !previousStartDate) {
    const today = new Date();
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const start = addMonths(monthStart, -4);
    const end = addDays(addMonths(monthStart, 1), -1);
    return { start, end };
  }

  const start = addMonths(previousStartDate, -5);
  const end = addDays(previousStartDate, -1);
  return { start, end };
};

const typeColors = {
  Appointment: '#17A2C4',
  Payment: '#92A125',
  Review: '#FDC02F',
  'Gift Certificate': '#7A46A3',
};

const CustomerJourneyScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const customer = route.params?.customer || null;
  const customerId = route.params?.customerId || getCustomerId(customer);
  const customerName = useMemo(() => getCustomerName(customer), [customer]);

  const [journeyItems, setJourneyItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const pageIndexRef = useRef(0);
  const rangeStartRef = useRef(null);
  const requestInFlightRef = useRef(false);

  const buildJourneyItems = useCallback((batch) => {
    console.log('[Journey] raw appointments:', JSON.stringify(batch?.appointments)?.slice(0, 500));
    console.log('[Journey] raw payments:', JSON.stringify(batch?.payments)?.slice(0, 500));

    const rawAppointments = getPagedResults(batch?.appointments);
    const appointmentItems = rawAppointments.map((item) => {
      const service = sanitizeText(getAppointmentServiceName(item));
      const staff = sanitizeText(getAppointmentStaffName(item));
      const isCancelled = getAppointmentCancelled(item);
      const date = getAppointmentJourneyDate(item);
      console.log('[Journey] appointment item - date:', date, 'keys:', Object.keys(item));
      return {
        type: 'Appointment',
        date,
        value: `${isCancelled ? 'Cancelled' : 'Booked'} ${service} with ${staff}`,
      };
    });

    const rawPayments = getPagedResults(batch?.payments);
    console.log('[Journey] parsed appointments:', appointmentItems.length, '| parsed payments:', rawPayments.length);
    const paymentItems = rawPayments.map((item) => {
      const date = getPaymentDate(item);
      console.log('[Journey] payment item - date:', date, 'keys:', Object.keys(item));
      return {
        type: 'Payment',
        date,
        value: `${currencySymbol}${getPaymentAmount(item)} by ${getPaymentMode(item) || '-'} for ${getPaymentType(item) || '-'}`,
      };
    });

    const reviewItems = getPagedResults(batch?.reviews).map((item) => ({
      type: 'Review',
      date: getReviewDate(item),
      value: getReviewComment(item) || '-',
      mood: getReviewRatingLabel(getReviewRating(item)),
    }));

    const giftItems = getPagedResults(batch?.giftCertificates).map((item) => {
      const recipient = getGiftRecipient(item);
      const recipientEmail = getGiftRecipientEmail(item);
      const recipientText = recipientEmail ? `${recipient} (${recipientEmail})` : recipient;
      return {
        type: 'Gift Certificate',
        date: getGiftPurchaseDate(item),
        value: `Purchased for ${recipientText || '-'} with balance ${currencySymbol}${getGiftBalance(item)}`,
      };
    });

    const allItems = [...appointmentItems, ...paymentItems, ...reviewItems, ...giftItems];
    const filtered = allItems.filter((item) => normalizeDate(item.date));
    console.log('[Journey] total before filter:', allItems.length, '| after date filter:', filtered.length);
    const dropped = allItems.filter((item) => !normalizeDate(item.date));
    if (dropped.length) console.log('[Journey] dropped (no valid date):', JSON.stringify(dropped));
    return filtered.sort((a, b) => normalizeDate(b.date).getTime() - normalizeDate(a.date).getTime());
  }, [currencySymbol]);

  const loadJourney = useCallback(async ({ reset = false } = {}) => {
    if (!customerId || !token || !tenantId) {
      setError('Customer journey is unavailable.');
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
      return;
    }
    setError(null);

    if (!reset && requestInFlightRef.current) {
      return;
    }

    requestInFlightRef.current = true;

    if (reset) {
      setRefreshing(true);
      pageIndexRef.current = 0;
      rangeStartRef.current = null;
      setHasMore(false);
    } else {
      setLoadingMore(true);
    }

    const currentPage = reset ? 0 : pageIndexRef.current;
    const currentRangeStart = reset ? null : rangeStartRef.current;
    const { start, end } = getJourneyRange(currentPage, currentRangeStart);

    try {
      const batch = await getCustomerJourneyBatch(customerId, token, tenantId, {
        startDate: toISODate(start),
        endDate: toISODate(end),
      });

      if (batch?.errors?.length === 4) {
        throw new Error('Journey batch failed.');
      }

      const nextItems = buildJourneyItems(batch);
      setJourneyItems((prev) => (reset ? nextItems : [...prev, ...nextItems]));
      rangeStartRef.current = start;
      pageIndexRef.current = reset ? 1 : pageIndexRef.current + 1;
      setHasMore(nextItems.length > 0);
      setError(null);
    } catch (loadError) {
      console.error('Failed to load customer journey:', loadError);
      setError('Unable to load customer journey.');
    } finally {
      requestInFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [buildJourneyItems, customerId, tenantId, token]);

  useEffect(() => {
    loadJourney({ reset: true });
  }, [loadJourney]);

  const renderItem = ({ item, index }) => (
    <View key={`journey-${index}`} style={styles.card}>
      <View style={[styles.accent, { backgroundColor: typeColors[item.type] || '#03A9F4' }]} />
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.typeText}>{item.type}</Text>
          {item.mood ? <Text style={styles.moodText}>{item.mood}</Text> : null}
        </View>
        <Text style={styles.detailText}>{sanitizeText(item.value)}</Text>
        <Text style={styles.dateText}>{formatDateTime(item.date)}</Text>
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
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => loadJourney({ reset: true })} testID="customerjourneyscreen-touchableopacity-1-btn">
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.customerName}>{customerName}</Text>
      <FlatList
        data={journeyItems}
        keyExtractor={(item, index) => String(`${item.type}-${item.date}-${index}`)}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadJourney({ reset: true })} />
        }
        ListEmptyComponent={<Text style={styles.emptyText}>No journey found.</Text>}
        ListFooterComponent={
          hasMore ? (
            <TouchableOpacity
              style={[styles.loadMoreButton, loadingMore && styles.disabledButton]}
              onPress={() => loadJourney()}
              disabled={loadingMore}
             testID="customerjourneyscreen-touchableopacity-2-btn">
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
    marginBottom: 10,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  accent: {
    width: 5,
  },
  content: {
    flex: 1,
    padding: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  typeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E1E1E',
  },
  moodText: {
    fontSize: 11,
    color: '#444',
    fontWeight: '600',
  },
  detailText: {
    marginTop: 4,
    fontSize: 13,
    color: '#2F2F2F',
    lineHeight: 19,
  },
  dateText: {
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

export default CustomerJourneyScreen;
