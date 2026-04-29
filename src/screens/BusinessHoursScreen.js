import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  ImageBackground,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getWorkSchedules, getStaff, getServices } from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const DAYS_OF_WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

const BusinessHoursScreen = () => {
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [schedules, setSchedules] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [serviceList, setServiceList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDay, setSelectedDay] = useState('MONDAY');

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [schedulesData, staffData, servicesData] = await Promise.all([
        getWorkSchedules(token, tenantId, 'REGULAR'),
        getStaff(token, tenantId),
        getServices(token, tenantId),
      ]);
      setSchedules(schedulesData || []);
      setStaffList(staffData || []);
      setServiceList(servicesData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (dateTimeString) => {
    if (!dateTimeString) return '';
    const date = new Date(dateTimeString);
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes.toString().padStart(2, '0');
    return `${displayHours}:${displayMinutes} ${ampm}`;
  };

  const getStaffName = (staffId) => {
    const staff = staffList.find((s) => s.id === staffId);
    return staff?.name || 'Unknown';
  };

  const getServiceName = (serviceId) => {
    const service = serviceList.find((s) => s.id === serviceId);
    return service?.title || 'All Services';
  };

  const getSchedulesForDay = (day) => {
    return schedules.filter(
      (schedule) =>
        schedule.recurringRule?.byday?.includes(day)
    );
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderDayButton = (day) => {
    const isSelected = selectedDay === day;
    const dayLabel = day.substring(0, 3);

    return (
      <TouchableOpacity
        key={day}
        style={[
          styles.dayButton,
          isSelected && styles.dayButtonActive,
        ]}
        onPress={() => setSelectedDay(day)}
       testID={`businesshoursscreen-touchableopacity-1-btn-${String(day?.id ?? day?.Id ?? day?.key ?? day?.orderId ?? day?.OrderId ?? day?.name ?? day?.label ?? day?.value ?? 'item')}`}>
        <Text
          style={[styles.dayButtonText, isSelected && styles.dayButtonTextActive]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {dayLabel}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderScheduleCard = ({ item }) => {
    return (
      <View style={styles.scheduleCard}>
        <View style={styles.scheduleCardLeft}>
          <View style={styles.timeContainer}>
            <Ionicons name="time-outline" size={18} color="#03A9F4" />
            <Text style={styles.timeText}>
              {formatTime(item.startDateTime)} - {formatTime(item.endDateTime)}
            </Text>
          </View>
          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color="#666" />
              <Text style={styles.detailText}>{getStaffName(item.staffId)}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="list-outline" size={14} color="#666" />
              <Text style={styles.detailText}>{getServiceName(item.serviceId)}</Text>
            </View>
          </View>
        </View>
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
        <Text style={styles.errorText}>Error: {error}</Text>
      </View>
    );
  }

  const daySchedules = getSchedulesForDay(selectedDay);

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.headerSpacer} />

        <View style={styles.infoCard}>
          <Ionicons name="information-circle-outline" size={20} color="#03A9F4" />
          <Text style={styles.infoText}>
            Regular working hours for your business
          </Text>
        </View>

        <View style={styles.daysContainer}>
          {DAYS_OF_WEEK.map(renderDayButton)}
        </View>

        {daySchedules.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="time-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Hours Set for {selectedDay}</Text>
          </View>
        ) : (
          <FlatList
            data={daySchedules}
            renderItem={renderScheduleCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  container: {
    flex: 1,
  },
  headerSpacer: {
    height: 100,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
  },
  infoText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  daysContainer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
  },
  dayButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginRight: 6,
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    borderRadius: 999,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  dayButtonActive: {
    backgroundColor: '#03A9F4',
  },
  dayButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  dayButtonTextActive: {
    color: '#fff',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  scheduleCard: {
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  scheduleCardLeft: {
    flex: 1,
  },
  toggleContainer: {
    marginLeft: 12,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 8,
  },
  detailsContainer: {
    marginLeft: 26,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 13,
    color: '#666',
    marginLeft: 6,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#fff',
    marginTop: 16,
  },
});

export default BusinessHoursScreen;
