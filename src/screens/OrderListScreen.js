import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ImageBackground } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { resolveServiceColor } from '../utils/serviceColor';

const OrderListScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { orderDetails, orderId } = route.params;
  const { currencySymbol } = useSelector(state => state.business);
  const { customBackgroundUri } = useSelector(state => state.background);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const appointments = orderDetails?.appointments || [];
  const customer = orderDetails?.customer;
  const customerName = customer ? `${customer.firstName || ''} ${customer.lastName || ''}`.trim() : 'Unknown Customer';

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDateHeader = (dateStr) => {
    const date = new Date(dateStr);
    const day = date.getDate();
    const month = date.toLocaleString('en-US', { month: 'long' }).toUpperCase();
    return `${day} ${month}`;
  };

  const getBookingStatus = (apt) => {
    if (apt.isCancelled) return 'CANCELLED';
    if (apt.isApproved === false) return 'UNAPPROVED';
    return 'BOOKING';
  };

  const handleReschedule = (appointment) => {
    navigation.navigate('RescheduleAppointment', {
      orderId: orderId,
      appointment: appointment,
      orderDetails: orderDetails
    });
  };

  const handleCancel = (appointment) => {
    navigation.navigate('AppointmentDetail', {
      orderId: orderId,
      appointmentId: appointment.id
    });
  };

  const groupByDate = () => {
    const grouped = {};
    appointments.forEach(apt => {
      const startTime = apt.startTime || apt.appointmentStartTime || '';
      const dateKey = startTime.split('T')[0];
      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(apt);
    });
    return grouped;
  };

  const groupedAppointments = groupByDate();

  const backgroundSource = customBackgroundUri 
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  return (
    <View style={{ flex: 1 }}>
      <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="orderlistscreen-touchableopacity-1-btn">
              <Ionicons name="chevron-back" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Order List</Text>
            <View style={{ width: 28 }} />
          </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {Object.entries(groupedAppointments).map(([dateKey, appts]) => (
            <View key={dateKey}>
              <Text style={styles.dateHeader}>{formatDate(dateKey)}</Text>
              {appts.map((apt) => {
                const startTime = apt.startTime || apt.appointmentStartTime || new Date().toISOString();
                return (
                <View key={apt.id} style={styles.appointmentCard}>
                  <View style={styles.cardLeft}>
                    <Text style={styles.cardDate}>{formatDateHeader(startTime)}</Text>
                    <Text style={styles.cardTime}>{formatTime(startTime)}</Text>
                    <Text style={styles.cardPrice}>{currencySymbol}{apt.cost || 0}</Text>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.cardRight}>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusText}>{getBookingStatus(apt)}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="ellipse" size={12} color={resolveServiceColor(apt, '#0099BC')} />
                      <Text style={styles.detailText}>{apt.serviceName}</Text>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="person" size={12} color="#999" />
                      <Text style={styles.detailText}>{customerName}</Text>
                    </View>

                    <View style={styles.staffRow}>
                      <Text style={styles.staffLabel}>STAFF</Text>
                      <Text style={styles.staffName}>{apt.staffName}</Text>
                    </View>

                    {!apt.isCancelled && (
                      <View style={styles.actionButtons}>
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => handleReschedule(apt)}
                         testID={`orderlistscreen-touchableopacity-2-btn-${String(apt?.id ?? apt?.Id ?? apt?.key ?? apt?.orderId ?? apt?.OrderId ?? apt?.name ?? apt?.label ?? apt?.value ?? 'item')}`}>
                          <Text style={styles.actionButtonText}>Reschedule</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => handleCancel(apt)}
                         testID={`orderlistscreen-touchableopacity-3-btn-${String(apt?.id ?? apt?.Id ?? apt?.key ?? apt?.orderId ?? apt?.OrderId ?? apt?.name ?? apt?.label ?? apt?.value ?? 'item')}`}>
                          <Text style={styles.actionButtonText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              );
              })}
            </View>
          ))}
        </ScrollView>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  dateHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
    marginBottom: 8,
  },
  appointmentCard: {
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  cardLeft: {
    width: 90,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardDate: {
    fontSize: 11,
    color: '#333',
    fontWeight: '600',
    textAlign: 'center',
  },
  cardTime: {
    fontSize: 13,
    color: '#999',
    marginTop: 2,
  },
  cardPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 6,
  },
  divider: {
    width: 1,
    backgroundColor: '#E0E0E0',
  },
  cardRight: {
    flex: 1,
    padding: 12,
  },
  statusBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 9,
    color: '#999',
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    color: '#333',
    marginLeft: 6,
  },
  staffRow: {
    marginTop: 2,
    marginBottom: 8,
  },
  staffLabel: {
    fontSize: 9,
    color: '#999',
    marginBottom: 1,
  },
  staffName: {
    fontSize: 12,
    color: '#666',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  actionButton: {
    marginLeft: 12,
  },
  actionButtonText: {
    fontSize: 14,
    color: '#4A9ECC',
    fontWeight: '600',
  },
});

export default OrderListScreen;
