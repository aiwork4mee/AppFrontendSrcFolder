import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSelector } from 'react-redux';
import { getAppointmentFeedRange } from '../api/appointyClient';
import AppointmentCard from '../components/AppointmentCard';
import GroupAppointmentCard from '../components/GroupAppointmentCard';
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

const getStartTime = (apt) =>
  apt?.appointmentStartTime || apt?.StartTime || apt?.appointmentTime || apt?.startTime || '';

const getServiceId = (apt) => apt?.serviceId ?? apt?.Service?.id ?? apt?.Service?.Id ?? apt?.ServiceId ?? null;
const getStaffId = (apt) => apt?.staffId ?? apt?.Staff?.id ?? apt?.Staff?.Id ?? apt?.StaffId ?? null;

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

const MonthEntityAppointmentsScreen = ({ route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { mode, entityId, entityName, monthDate, selectedDate } = route.params || {};

  const parsedMonthDate = parseRouteDate(monthDate);
  const startDate = toYmd(new Date(parsedMonthDate.getFullYear(), parsedMonthDate.getMonth(), 1));
  const endDate = toYmd(new Date(parsedMonthDate.getFullYear(), parsedMonthDate.getMonth() + 1, 0));

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!token || !tenantId) return;

      setLoading(true);
      setError('');
      try {
        const data = await getAppointmentFeedRange(startDate, endDate, token, tenantId);
        if (!active) return;

        const filtered = (data || []).filter((apt) => {
          const id = mode === 'service' ? getServiceId(apt) : getStaffId(apt);
          const matchesEntity = String(id) === String(entityId);
          if (!selectedDate) return matchesEntity;
          const aptDate = toYmd(getStartTime(apt));
          return matchesEntity && aptDate === selectedDate;
        });

        setAppointments(filtered);
      } catch (_err) {
        if (!active) return;
        setAppointments([]);
        setError('Failed to load filtered appointments.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [endDate, entityId, mode, selectedDate, startDate, tenantId, token]);

  const grouped = useMemo(() => groupAppointments(appointments).sort(compareByStart), [appointments]);
  const datedSections = useMemo(() => {
    const map = new Map();

    grouped.forEach((item) => {
      const start = getStartTime(item);
      const dateKey = toYmd(start);
      if (!map.has(dateKey)) {
        map.set(dateKey, {
          key: dateKey,
          label: new Date(start).toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          items: [],
        });
      }
      map.get(dateKey).items.push(item);
    });

    return Array.from(map.values()).sort((a, b) => new Date(a.key) - new Date(b.key));
  }, [grouped]);
  const monthTitle = new Date(monthDate || Date.now()).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{entityName || 'Appointments'}</Text>
        <Text style={styles.subtitle}>
          {mode === 'service' ? 'Service' : 'Staff'} • {selectedDate
            ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : monthTitle}
        </Text>

        {loading && <ActivityIndicator size="small" color="#03A9F4" style={styles.loading} />}
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        {!loading && grouped.length === 0 && (
          <Text style={styles.emptyText}>No Appointments Yet.</Text>
        )}

        {!loading &&
          datedSections.map((section) => (
            <View key={section.key} style={styles.sectionBlock}>
              <Text style={styles.sectionDate}>{section.label}</Text>
              {section.items.map((item) =>
                item?.isGroup ? (
                  <GroupAppointmentCard key={item.groupKey} group={item} />
                ) : (
                  <AppointmentCard
                    key={String(item?.Id || item?.id || `${entityId}-${getStartTime(item)}`)}
                    appointment={item}
                  />
                )
              )}
            </View>
          ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  title: {
    color: '#27333b',
    fontSize: 18,
    fontWeight: '700',
    marginHorizontal: 16,
    marginBottom: 2,
  },
  subtitle: {
    color: '#66717b',
    fontSize: 12,
    marginHorizontal: 16,
    marginBottom: 10,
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
    color: '#66717b',
    fontSize: 12,
    marginHorizontal: 16,
    paddingVertical: 10,
  },
  sectionBlock: {
    marginBottom: 8,
  },
  sectionDate: {
    color: '#55616b',
    fontSize: 12,
    fontWeight: '700',
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 2,
  },
});

export default MonthEntityAppointmentsScreen;
