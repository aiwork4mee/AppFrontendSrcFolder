import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CalendarList } from 'react-native-calendars';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { getAppointmentFeedRange } from '../api/appointyClient';
import FilterOverlay from '../components/FilterOverlay';
import { fetchServices, fetchStaff } from '../store/createAppointmentSlice';
import { clearFilters } from '../store/appointmentSlice';
import { applyAppointmentFilters } from '../utils/appointmentFilters';
import { formatSummaryAmount, getExpectedRevenueAndTotalRecords } from '../utils/appointmentMetrics';
import { resolveServiceColor } from '../utils/serviceColor';

const toYmd = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseRouteDate = (dateLike) => {
  if (!dateLike) return new Date();
  if (typeof dateLike === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateLike)) {
    const [y, m, d] = dateLike.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0);
  }
  const parsed = new Date(dateLike);
  if (Number.isNaN(parsed.getTime())) return new Date();
  return parsed;
};

const getMonthRange = (year, monthIndexZeroBased) => {
  const first = new Date(year, monthIndexZeroBased, 1);
  const last = new Date(year, monthIndexZeroBased + 1, 0);
  return { start: toYmd(first), end: toYmd(last) };
};

const getStartTime = (apt) =>
  apt?.appointmentStartTime || apt?.StartTime || apt?.appointmentTime || apt?.startTime || '';

const getServiceId = (apt) => apt?.serviceId ?? apt?.Service?.id ?? apt?.Service?.Id ?? apt?.ServiceId ?? 'na';
const getStaffId = (apt) => apt?.staffId ?? apt?.Staff?.id ?? apt?.Staff?.Id ?? apt?.StaffId ?? 'na';
const getServiceName = (apt) => apt?.serviceName || apt?.Service?.title || apt?.Service?.Name || 'Unknown Service';
const getStaffName = (apt) => apt?.staffName || apt?.Staff?.name || apt?.Staff?.Name || 'Unknown Staff';
const getEntityId = (entity) => entity?.id ?? entity?.Id ?? null;
const getServiceImage = (apt) =>
  apt?.serviceImage ||
  apt?.Service?.image?.cover ||
  apt?.Service?.image?.Cover ||
  apt?.Service?.Image?.Cover ||
  apt?.Service?.Image?.cover ||
  apt?.service?.image?.cover ||
  apt?.service?.image?.Cover ||
  '';
const getStaffImage = (apt) =>
  apt?.staffPicture ||
  apt?.Staff?.profilePicture ||
  apt?.Staff?.ProfilePicture ||
  apt?.staff?.profilePicture ||
  apt?.staff?.ProfilePicture ||
  '';
const getTitleInitial = (title) => {
  const safe = String(title || '').trim();
  if (!safe) return '?';
  return safe.charAt(0).toUpperCase();
};
const getTitleInitials = (title, count = 1) => {
  const safe = String(title || '').trim();
  if (!safe) return '?';
  const lettersOnly = safe.replace(/[^a-zA-Z0-9]+/g, '');
  if (!lettersOnly) return '?';
  return lettersOnly.slice(0, Math.max(1, count)).toUpperCase();
};
const getServiceImageFromEntity = (service) =>
  service?.image?.cover ||
  service?.image?.Cover ||
  service?.Image?.cover ||
  service?.Image?.Cover ||
  service?.cover ||
  service?.Cover ||
  '';
const getStaffImageFromEntity = (staff) =>
  staff?.profilePicture ||
  staff?.ProfilePicture ||
  staff?.profile?.picture ||
  '';

const MonthViewScreen = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const filters = useSelector((state) => state.appointments.filters);
  const staff = useSelector((state) => state.createAppointment?.staff || []);
  const services = useSelector((state) => state.createAppointment?.services || []);
  const initialDate = parseRouteDate(route.params?.date);
  const initialDateStr = toYmd(initialDate);

  const [selectedDate, setSelectedDate] = useState(null);
  const [activeTab, setActiveTab] = useState('staff');
  const [currentMonth, setCurrentMonth] = useState({
    year: initialDate.getFullYear(),
    month: initialDate.getMonth(),
  });
  const [monthAppointments, setMonthAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isFilterVisible, setIsFilterVisible] = useState(false);
  const cacheRef = useRef({});

  useEffect(() => {
    if (!staff || staff.length === 0) {
      dispatch(fetchStaff());
    }
    if (!services || services.length === 0) {
      dispatch(fetchServices());
    }
  }, [dispatch, services, staff]);

  const staffImageById = useMemo(() => {
    const map = new Map();
    (staff || []).forEach((member) => {
      const id = getEntityId(member);
      if (id === null || id === undefined) return;
      const image = getStaffImageFromEntity(member);
      if (image) {
        map.set(String(id), image);
      }
    });
    return map;
  }, [staff]);

  const serviceImageById = useMemo(() => {
    const map = new Map();
    (services || []).forEach((service) => {
      const id = getEntityId(service);
      if (id === null || id === undefined) return;
      const image = getServiceImageFromEntity(service);
      if (image) {
        map.set(String(id), image);
      }
    });
    return map;
  }, [services]);

  const serviceColorById = useMemo(() => {
    const map = new Map();
    (services || []).forEach((service) => {
      const id = getEntityId(service);
      if (id === null || id === undefined) return;
      map.set(String(id), resolveServiceColor(service));
    });
    return map;
  }, [services]);

  useEffect(() => {
    let active = true;

    const fetchMonth = async () => {
      if (!token || !tenantId) return;
      const cacheKey = `${currentMonth.year}-${String(currentMonth.month + 1).padStart(2, '0')}`;
      if (cacheRef.current[cacheKey]) {
        setMonthAppointments(cacheRef.current[cacheKey]);
        return;
      }

      const { start, end } = getMonthRange(currentMonth.year, currentMonth.month);
      setLoading(true);
      setError('');
      try {
        const data = await getAppointmentFeedRange(start, end, token, tenantId);
        if (!active) return;
        const list = data || [];
        cacheRef.current[cacheKey] = list;
        setMonthAppointments(list);
      } catch (_err) {
        if (!active) return;
        setMonthAppointments([]);
        setError('Failed to load month appointments.');
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchMonth();
    return () => {
      active = false;
    };
  }, [currentMonth, tenantId, token]);

  const markedDates = useMemo(() => {
    const out = {};
    (monthAppointments || []).forEach((item) => {
      const key = toYmd(getStartTime(item));
      if (!key) return;
      out[key] = { ...(out[key] || {}), marked: true, dotColor: '#03A9F4' };
    });
    if (selectedDate) {
      out[selectedDate] = { ...(out[selectedDate] || {}), selected: true, selectedColor: '#03A9F4' };
    }
    return out;
  }, [monthAppointments, selectedDate]);

  const currentMonthLabel = useMemo(() => {
    const d = new Date(currentMonth.year, currentMonth.month, 1);
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }, [currentMonth]);
  const filteredAppointments = useMemo(
    () => applyAppointmentFilters(monthAppointments, filters),
    [monthAppointments, filters]
  );

  const selectedDateAppointments = useMemo(() => {
    if (!selectedDate) return filteredAppointments;
    return (filteredAppointments || []).filter((apt) => {
      const aptDate = toYmd(getStartTime(apt));
      return aptDate === selectedDate;
    });
  }, [filteredAppointments, selectedDate]);
  const summary = useMemo(() => getExpectedRevenueAndTotalRecords(selectedDateAppointments), [selectedDateAppointments]);
  const activeFilterCount =
    (filters?.services?.length || 0) +
    (filters?.staff?.length || 0) +
    (filters?.appointmentStatus?.length || 0) +
    (filters?.arrivalStatus?.length || 0);

  const listItems = useMemo(() => {
    const map = new Map();

    (selectedDateAppointments || []).forEach((apt) => {
      const key = activeTab === 'staff' ? getStaffId(apt) : getServiceId(apt);
      if (key === null || key === undefined || key === 'na') return;
      const title = activeTab === 'staff' ? getStaffName(apt) : getServiceName(apt);
      const iconFromFeed = activeTab === 'staff' ? getStaffImage(apt) : getServiceImage(apt);
      const iconFromLookup =
        activeTab === 'staff' ? staffImageById.get(String(key)) || '' : serviceImageById.get(String(key)) || '';
      const iconUri = iconFromFeed || iconFromLookup;
      const colorFromFeed = activeTab === 'service' ? resolveServiceColor(apt, '') : '';
      const colorFromLookup = activeTab === 'service' ? serviceColorById.get(String(key)) || '' : '';
      const resolvedColor = colorFromFeed || colorFromLookup;

      if (!map.has(String(key))) {
        map.set(String(key), {
          id: String(key),
          title,
          count: 0,
          iconUri: iconUri || '',
          color: resolvedColor || '',
        });
      }
      if (!map.get(String(key)).iconUri && iconUri) {
        map.get(String(key)).iconUri = iconUri;
      }
      if (!map.get(String(key)).color && resolvedColor) {
        map.get(String(key)).color = resolvedColor;
      }
      map.get(String(key)).count += 1;
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.title.localeCompare(b.title);
    });
  }, [activeTab, selectedDateAppointments, serviceColorById, serviceImageById, staffImageById]);

  const openEntityAppointments = (item) => {
    const monthDate = `${currentMonth.year}-${String(currentMonth.month + 1).padStart(2, '0')}-01`;
    navigation.navigate('MonthEntityAppointments', {
      mode: activeTab,
      entityId: item.id,
      entityName: item.title,
      monthDate,
      selectedDate,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.calendarWrap}>
        <CalendarList
          current={selectedDate || initialDateStr}
          pastScrollRange={12}
          futureScrollRange={12}
          horizontal
          pagingEnabled
          markedDates={markedDates}
          onVisibleMonthsChange={(months) => {
            if (months && months[0]) {
              const m = months[0];
              setCurrentMonth({ year: m.year, month: m.month - 1 });
            }
          }}
          onDayPress={(d) => setSelectedDate(d.dateString)}
          theme={{
            calendarBackground: '#f5f5f5',
            dayTextColor: '#333',
            monthTextColor: '#333',
            todayTextColor: '#03A9F4',
            textDisabledColor: '#c0c5cb',
            selectedDayBackgroundColor: '#03A9F4',
            selectedDayTextColor: '#fff',
            arrowColor: '#03A9F4',
            textSectionTitleColor: '#7b8790',
            textDayFontSize: 15,
            textMonthFontSize: 20,
            textDayHeaderFontSize: 12,
          }}
        />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.listContent}>
        <Text style={styles.selectedDateText}>
          {selectedDate
            ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })
            : currentMonthLabel}
        </Text>
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'staff' && styles.tabButtonActive]}
            onPress={() => setActiveTab('staff')}
           testID="monthviewscreen-touchableopacity-1-btn">
            <Text style={[styles.tabText, activeTab === 'staff' && styles.tabTextActive]}>Staff</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'service' && styles.tabButtonActive]}
            onPress={() => setActiveTab('service')}
           testID="monthviewscreen-touchableopacity-2-btn">
            <Text style={[styles.tabText, activeTab === 'service' && styles.tabTextActive]}>Service</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.helperText}>
          {selectedDate
            ? `Tap an item to open appointments filtered by that ${activeTab}.`
            : 'Select a date to view appointments for that day.'}
        </Text>
        {loading && <ActivityIndicator size="small" color="#03A9F4" style={styles.loading} />}
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {!loading && listItems.length === 0 && (
          <Text style={styles.emptyText}>
            {selectedDate ? 'No appointments for this date.' : 'No appointments this month.'}
          </Text>
        )}

        {!loading &&
          listItems.map((item) => (
            <TouchableOpacity key={item.id} style={styles.listRow} onPress={() => openEntityAppointments(item)} testID={`monthviewscreen-touchableopacity-3-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
              <View style={styles.leftRow}>
                <View
                  style={[
                    styles.iconWrap,
                    activeTab === 'service' ? styles.iconWrapService : styles.iconWrapStaff,
                    activeTab === 'service' && item.color ? { backgroundColor: item.color, borderColor: item.color } : null,
                  ]}
                >
                  {item.iconUri ? (
                    <Image source={{ uri: item.iconUri }} style={styles.iconImage} resizeMode="cover" />
                  ) : (
                    <Text style={[styles.iconFallbackText, activeTab === 'service' && item.color ? styles.iconFallbackTextOnColor : null]}>
                      {activeTab === 'service' ? getTitleInitials(item.title, 2) : getTitleInitial(item.title)}
                    </Text>
                  )}
                </View>
                <Text style={styles.listTitle}>{item.title}</Text>
              </View>
              <View style={styles.rightRow}>
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>{item.count}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#98a1a8" />
              </View>
            </TouchableOpacity>
          ))}
      </ScrollView>
      {!loading && (
        <View
          style={[
            styles.summaryBar,
            {
              paddingBottom: Math.max(insets.bottom, 8),
              marginBottom: insets.bottom > 0 ? 0 : 8,
            },
          ]}
        >
          <View style={styles.summaryRow}>
            <View style={styles.summaryMetrics}>
              <Text style={styles.summaryText}>
                Expected Revence: {currencySymbol} {formatSummaryAmount(summary.expectedRevenue)}
              </Text>
              <Text style={styles.summaryText}>Total records: {summary.totalRecords}</Text>
            </View>
            <View style={styles.summaryControls}>
              <TouchableOpacity style={styles.actionButton} onPress={() => setIsFilterVisible(true)} testID="monthviewscreen-touchableopacity-4-btn">
                <Ionicons name="funnel-outline" size={18} color="#fff" />
                {activeFilterCount > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
              {activeFilterCount > 0 && (
                <TouchableOpacity style={styles.clearButton} onPress={() => dispatch(clearFilters())} testID="monthviewscreen-touchableopacity-5-btn">
                  <Text style={styles.clearButtonText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      )}
      <FilterOverlay visible={isFilterVisible} onClose={() => setIsFilterVisible(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  calendarWrap: {
    height: 360,
    borderBottomWidth: 1,
    borderBottomColor: '#e4e7ea',
  },
  listContent: {
    paddingTop: 10,
    paddingBottom: 16,
  },
  scroll: {
    flex: 1,
  },
  selectedDateText: {
    color: '#5f6972',
    fontSize: 14,
    fontWeight: '700',
    marginHorizontal: 16,
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryMetrics: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
    marginRight: 8,
  },
  summaryControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#000',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  clearButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#000',
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: '#dde3e8',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: '#03A9F4',
  },
  tabText: {
    color: '#6a747d',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#fff',
  },
  helperText: {
    color: '#6f7780',
    fontSize: 12,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  loading: {
    marginVertical: 12,
  },
  errorText: {
    color: '#d9534f',
    marginHorizontal: 16,
    marginBottom: 8,
  },
  emptyText: {
    color: '#68737d',
    fontSize: 12,
    marginHorizontal: 16,
    paddingVertical: 10,
  },
  listRow: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e5ea',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  iconWrapStaff: {
    backgroundColor: '#ebf8fe',
    borderColor: '#c4e8f8',
  },
  iconWrapService: {
    backgroundColor: '#fff4e8',
    borderColor: '#ffe0bf',
  },
  iconImage: {
    width: '100%',
    height: '100%',
  },
  iconFallbackText: {
    color: '#4d6a7a',
    fontSize: 13,
    fontWeight: '700',
  },
  iconFallbackTextOnColor: {
    color: '#fff',
  },
  listTitle: {
    color: '#27333b',
    fontSize: 14,
    flex: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countBadge: {
    minWidth: 26,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    marginRight: 8,
  },
  countText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryBar: {
    backgroundColor: '#000',
    paddingTop: 10,
    paddingHorizontal: 16,
    gap: 4,
  },
  summaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default MonthViewScreen;
