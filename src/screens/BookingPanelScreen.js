import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { getBookingFeedNotifications, getNotificationCounts } from '../api/appointyClient';
import BookingAppointmentCard from '../components/BookingAppointmentCard';
import { loadBackgroundImage } from '../store/backgroundSlice';

const readValue = (obj, ...keys) => {
  for (const key of keys) {
    if (obj && obj[key] !== undefined && obj[key] !== null) return obj[key];
  }
  return null;
};

const toDate = (value) => {
  if (!value) return null;
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const formatDateHeader = (value) => {
  const dt = toDate(value);
  if (!dt) return '';
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const BookingPanelScreen = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const { token, tenantId } = useSelector((s) => s.auth);
  const { customBackgroundUri } = useSelector((s) => s.background);
  const [items, setItems] = useState([]);
  const [nextUrl, setNextUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const loadCount = useCallback(async () => {
    if (!token || !tenantId) return;
    try {
      const data = await getNotificationCounts(token, tenantId);
      const value = Number(readValue(data, 'newBookings', 'NewBookings') || 0);
      setUnreadCount(Number.isFinite(value) ? value : 0);
    } catch (_e) {
      setUnreadCount(0);
    }
  }, [token, tenantId]);

  const loadFeed = useCallback(
    async ({ reset = false } = {}) => {
      if (!token || !tenantId) return;
      if (reset) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError('');

      try {
        const data = await getBookingFeedNotifications(token, tenantId, {
          offset: 0,
          limit: 10,
        });
        const incoming = readValue(data, 'results', 'Results') || [];
        setItems(Array.isArray(incoming) ? incoming : []);
        setNextUrl(readValue(data, 'next_URL', 'nextUrl', 'Next_URL', 'NextUrl') || null);
      } catch (e) {
        setError(e?.message || 'Failed to load bookings.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [token, tenantId]
  );

  const loadMore = useCallback(async () => {
    if (!token || !tenantId || !nextUrl || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const data = await getBookingFeedNotifications(token, tenantId, { nextUrl });
      const incoming = readValue(data, 'results', 'Results') || [];
      const next = readValue(data, 'next_URL', 'nextUrl', 'Next_URL', 'NextUrl') || null;
      setItems((prev) => prev.concat(Array.isArray(incoming) ? incoming : []));
      setNextUrl(next);
    } catch (_e) {
      // Keep existing data visible on paging failures.
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, nextUrl, tenantId, token]);

  useFocusEffect(
    useCallback(() => {
      loadCount();
      loadFeed();
    }, [loadCount, loadFeed])
  );

  const sections = useMemo(() => {
    const map = new Map();
    (items || []).forEach((item) => {
      const key = readValue(item, 'lastActivityDateTime', 'LastActivityDateTime');
      const date = toDate(key);
      const groupKey = date ? date.toISOString().slice(0, 10) : 'unknown';
      if (!map.has(groupKey)) {
        map.set(groupKey, { title: formatDateHeader(key), sortKey: groupKey, data: [] });
      }
      map.get(groupKey).data.push(item);
    });

    return Array.from(map.values()).sort((a, b) => (a.sortKey < b.sortKey ? 1 : -1));
  }, [items]);

  const onOpenDetail = (item) => {
    navigation.navigate('AppointmentDetail', {
      appointmentId: readValue(item, 'id', 'Id'),
      orderId: readValue(item, 'orderId', 'OrderId'),
      appointmentFromFeed: item,
      fromBookingPanel: true,
    });
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ImageBackground source={backgroundSource} style={styles.bg} resizeMode="cover">
        <View style={styles.overlay}>
          <View style={styles.header}>
            <Text style={styles.title}>Bookings</Text>
            <View style={styles.headerRight}>
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              ) : null}
            </View>
          </View>

          {isLoading && items.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#03A9F4" />
            </View>
          ) : null}

          {!isLoading && error ? (
            <View style={styles.center}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={() => loadFeed({ reset: true })} testID="bookingpanelscreen-touchableopacity-1-btn">
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {!error ? (
            <SectionList
              sections={sections}
              keyExtractor={(item, index) => `${readValue(item, 'id', 'Id', 'orderId', 'OrderId') || index}-${index}`}
              stickySectionHeadersEnabled={false}
              refreshControl={
                <RefreshControl refreshing={isRefreshing} onRefresh={() => loadFeed({ reset: true })} />
              }
              contentContainerStyle={sections.length === 0 ? styles.emptyContent : styles.listContent}
              renderSectionHeader={({ section }) => (
                <Text style={styles.sectionHeader}>{section.title || 'Recent'}</Text>
              )}
              renderItem={({ item }) => (
                <BookingAppointmentCard appointment={item} onPress={() => onOpenDetail(item)} />
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>No Bookings</Text>}
              ListFooterComponent={
                <View style={styles.footerWrap}>
                  {isLoadingMore ? (
                    <View style={styles.footerLoader}>
                      <ActivityIndicator size="small" color="#03A9F4" />
                    </View>
                  ) : null}
                  {!isLoadingMore && nextUrl ? (
                    <TouchableOpacity style={styles.getMoreButton} onPress={loadMore} testID="bookingpanelscreen-touchableopacity-2-btn">
                      <Text style={styles.getMoreText}>Get More</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              }
            />
          ) : null}
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  bg: { flex: 1, backgroundColor: '#000000' },
  overlay: { flex: 1, backgroundColor: 'rgba(5, 14, 22, 0.42)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '700' },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  badgeText: { color: '#FFF', fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#F8D7DA', marginBottom: 12 },
  retryBtn: {
    backgroundColor: '#03A9F4',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  retryText: { color: '#fff', fontWeight: '600' },
  sectionHeader: {
    color: '#E2EAF1',
    fontSize: 12,
    letterSpacing: 0.5,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 8,
    marginHorizontal: 16,
  },
  listContent: { paddingBottom: 24 },
  emptyContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#FFFFFF', fontSize: 16 },
  footerWrap: { paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  footerLoader: { paddingVertical: 12 },
  getMoreButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  getMoreText: {
    color: '#1A2732',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default BookingPanelScreen;
