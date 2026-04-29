import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { getAppointmentFeedRange } from '../api/appointyClient';
import AppointmentCard from '../components/AppointmentCard';
import FilterOverlay from '../components/FilterOverlay';
import GroupAppointmentCard from '../components/GroupAppointmentCard';
import { clearFilters } from '../store/appointmentSlice';
import { applyAppointmentFilters } from '../utils/appointmentFilters';
import { formatSummaryAmount, getExpectedRevenueAndTotalRecords } from '../utils/appointmentMetrics';
import { resolveServiceColor } from '../utils/serviceColor';

const WEEK_DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

const startOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const getStartTime = (apt) =>
  apt?.appointmentStartTime || apt?.StartTime || apt?.appointmentTime || apt?.startTime || '';

const getServiceId = (apt) => apt?.serviceId ?? apt?.Service?.id ?? apt?.Service?.Id ?? apt?.ServiceId ?? 'na';
const getStaffId = (apt) => apt?.staffId ?? apt?.Staff?.id ?? apt?.Staff?.Id ?? apt?.StaffId ?? 'na';

const groupAppointments = (list) => {
  const grouped = {};

  (list || []).forEach((apt) => {
    const start = getStartTime(apt);
    const serviceId = getServiceId(apt);
    const staffId = getStaffId(apt);
    const key = `${start}_${serviceId}_${staffId}`;

    if (!grouped[key]) {
      grouped[key] = {
        groupKey: key,
        isGroup: false,
        appointments: [],
        appointmentStartTime: start,
        serviceId,
        staffId,
        serviceName: apt?.serviceName || apt?.Service?.title || apt?.Service?.Name,
        staffName: apt?.staffName || apt?.Staff?.name || apt?.Staff?.Name,
        serviceColor: resolveServiceColor(apt),
        totalQuantity: 0,
      };
    }

    grouped[key].appointments.push(apt);
    grouped[key].totalQuantity += Number(apt?.quantity ?? apt?.Quantity ?? 1) || 1;
  });

  return Object.values(grouped).map((group) => {
    if (group.appointments.length > 1) {
      group.isGroup = true;
      return group;
    }
    return group.appointments[0];
  });
};

const compareByStart = (a, b) => {
  const t1 = new Date(getStartTime(a)).getTime();
  const t2 = new Date(getStartTime(b)).getTime();
  return t1 - t2;
};

const WeekViewScreen = ({ route }) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const filters = useSelector((state) => state.appointments.filters);
  const initialDate = parseRouteDate(route.params?.date);

  const [weekStart, setWeekStart] = useState(startOfWeek(initialDate));
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isFilterVisible, setIsFilterVisible] = useState(false);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart]
  );

  useEffect(() => {
    let active = true;

    const loadWeek = async () => {
      if (!token || !tenantId) return;
      setLoading(true);
      setError('');
      try {
        const startDate = toYmd(weekStart);
        const endDate = toYmd(addDays(weekStart, 6));
        const data = await getAppointmentFeedRange(startDate, endDate, token, tenantId);
        if (!active) return;
        setAppointments(data || []);
      } catch (_err) {
        if (!active) return;
        setAppointments([]);
        setError('Failed to load week appointments.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadWeek();
    return () => {
      active = false;
    };
  }, [tenantId, token, weekStart]);

  const weekRangeText = `${weekDays[0].toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })} - ${weekDays[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const filteredAppointments = useMemo(
    () => applyAppointmentFilters(appointments, filters),
    [appointments, filters]
  );
  const summary = useMemo(
    () => getExpectedRevenueAndTotalRecords(filteredAppointments),
    [filteredAppointments]
  );
  const activeFilterCount =
    (filters?.services?.length || 0) +
    (filters?.staff?.length || 0) +
    (filters?.appointmentStatus?.length || 0) +
    (filters?.arrivalStatus?.length || 0);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => setWeekStart((prev) => addDays(prev, -7))}
         testID="weekviewscreen-touchableopacity-1-btn">
          <Ionicons name="chevron-back" size={18} color="#03A9F4" />
        </TouchableOpacity>
        <Text style={styles.headerText}>{weekRangeText}</Text>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => setWeekStart((prev) => addDays(prev, 7))}
         testID="weekviewscreen-touchableopacity-2-btn">
          <Ionicons name="chevron-forward" size={18} color="#03A9F4" />
        </TouchableOpacity>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {loading && <ActivityIndicator size="small" color="#03A9F4" style={styles.loading} />}
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {!loading &&
          weekDays.map((day) => {
            const dayKey = toYmd(day);
            const dayAppointments = filteredAppointments.filter((apt) => toYmd(getStartTime(apt)) === dayKey);
            const grouped = groupAppointments(dayAppointments).sort(compareByStart);

            return (
              <View key={dayKey} style={styles.dayBlock}>
                <Text style={styles.dayTitle}>
                  {WEEK_DAY_LABELS[day.getDay()]} {day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </Text>
                {grouped.length === 0 ? (
                  <Text style={styles.emptyText}>No Appointments Yet.</Text>
                ) : (
                  grouped.map((item) =>
                    item?.isGroup ? (
                      <GroupAppointmentCard key={item.groupKey} group={item} />
                    ) : (
                      <AppointmentCard key={String(item?.Id || item?.id || `${dayKey}-${getStartTime(item)}`)} appointment={item} />
                    )
                  )
                )}
              </View>
            );
          })}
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
              <TouchableOpacity style={styles.actionButton} onPress={() => setIsFilterVisible(true)} testID="weekviewscreen-touchableopacity-3-btn">
                <Ionicons name="funnel-outline" size={18} color="#fff" />
                {activeFilterCount > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
              {activeFilterCount > 0 && (
                <TouchableOpacity style={styles.clearButton} onPress={() => dispatch(clearFilters())} testID="weekviewscreen-touchableopacity-4-btn">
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e6ea',
  },
  navButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#d9e3ea',
  },
  headerText: {
    color: '#27333b',
    fontSize: 14,
    fontWeight: '700',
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
  content: {
    paddingVertical: 8,
    paddingBottom: 16,
  },
  scroll: {
    flex: 1,
  },
  loading: {
    marginVertical: 16,
  },
  errorText: {
    color: '#d9534f',
    marginHorizontal: 16,
    marginBottom: 12,
  },
  dayBlock: {
    marginBottom: 10,
  },
  dayTitle: {
    color: '#56636e',
    fontSize: 13,
    fontWeight: '700',
    marginHorizontal: 16,
    marginBottom: 2,
  },
  emptyText: {
    color: '#687480',
    fontSize: 12,
    marginHorizontal: 16,
    paddingVertical: 10,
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

export default WeekViewScreen;
