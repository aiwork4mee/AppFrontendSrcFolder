import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { resolveServiceColor } from '../utils/serviceColor';

const AppointmentCard = ({ appointment }) => {
  const navigation = useNavigation();
  const { currencySymbol } = useSelector((state) => state.business);
  
  // Handle different API response formats from get-appointment-details.js
  const startTime = appointment.StartTime || appointment.appointmentStartTime || appointment.appointmentTime || appointment.startTime;
  const service = appointment.Service || { Name: appointment.serviceName || appointment.service?.title || appointment.service?.name || 'Unknown Service' };
  const customer = appointment.Customer || { 
    FirstName: appointment.customerFirstName || appointment.customerName?.split(' ')[0] || appointment.customer?.firstName || 'Unknown',
    LastName: appointment.customerLastName || appointment.customerName?.split(' ').slice(1).join(' ') || appointment.customer?.lastName || ''
  };
  const staff = appointment.Staff || { Name: appointment.staffName || appointment.staff?.name || 'Unknown Staff' };
  const cost = appointment.Cost || appointment.cost || appointment.price || appointment.service?.price || '0';
  const serviceColor = resolveServiceColor(appointment);
  const isCancelled = appointment.isCancelled || false;
  const isPaid = appointment.isPaid || false;
  const isApproved = appointment.isApproved !== undefined ? appointment.isApproved : true;
  const isFailed = appointment.isFailed || false;

  // Check if appointment is upcoming (in the future)
  const now = new Date();
  const appointmentTime = new Date(startTime);
  const isUpcoming = appointmentTime > now;

  // Format relative date (Today, Tomorrow, Yesterday, or actual date)
  const getRelativeDateLabel = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const appointmentDate = new Date(appointmentTime);
    appointmentDate.setHours(0, 0, 0, 0);

    if (appointmentDate.getTime() === today.getTime()) {
      return 'Today';
    } else if (appointmentDate.getTime() === tomorrow.getTime()) {
      return 'Tomorrow';
    } else if (appointmentDate.getTime() === yesterday.getTime()) {
      return 'Yesterday';
    }

    return appointmentDate.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    });
  };

  const relativeDateLabel = getRelativeDateLabel();

  const handlePress = () => {
    const orderId = appointment.orderId || appointment.OrderId || appointment.order_id;
    if (orderId) {
      navigation.navigate('AppointmentDetail', { 
        orderId,
        appointmentFromFeed: appointment 
      });
    }
  };

  const handleCustomerPress = (event) => {
    event?.stopPropagation?.();
    handlePress();
  };

  let statusText = null;
  let statusStyle = null;

  if (isApproved === false) {
    statusText = 'Unapproved';
    statusStyle = styles.unapprovedText;
  }
  if (isPaid === true) {
    statusText = 'Paid';
    statusStyle = styles.paidText;
  }
  if (isApproved === false && isFailed === true) {
    statusText = 'Failed';
    statusStyle = styles.failedText;
  }
  if (isCancelled === true) {
    statusText = 'Cancelled';
    statusStyle = styles.cancelledText;
  }

  const appointmentKey =
    appointment.orderId ||
    appointment.OrderId ||
    appointment.order_id ||
    appointment.id ||
    appointment.Id ||
    'item';

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.7}
      testID={`appointmentcard-touchableopacity-1-btn-${String(appointmentKey)}`}
    >
    <View style={[styles.container, { borderLeftColor: serviceColor }]}>
      <View style={[
        styles.leftSection, 
        isUpcoming && { backgroundColor: serviceColor }
      ]}>
        <View style={styles.timeContainer}>
          {relativeDateLabel && (
            <Text style={[
              styles.dateLabel,
              isUpcoming && styles.upcomingText
            ]} numberOfLines={1}>
              {relativeDateLabel}
            </Text>
          )}
          <Text style={[
            styles.time, 
            isUpcoming && styles.upcomingText
          ]}>
            {startTime ? new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase() : 'Unknown Time'}
          </Text>
        </View>
        <Text style={[
          styles.price, 
          isUpcoming && styles.upcomingText
        ]}>
          {currencySymbol}{cost}
        </Text>
      </View>
      
      <View style={styles.separator} />
      
      <View style={styles.mainContent}>
        <View style={styles.serviceSection}>
          <View style={[styles.serviceCircle, { borderColor: serviceColor }]} />
          <Text style={styles.serviceName}>{service.Name}</Text>
        </View>
        
        <View style={styles.dividerLine} />
        
        <TouchableOpacity
          style={styles.customerSection}
          onPress={handleCustomerPress}
          activeOpacity={0.7}
          testID={`appointmentcard-touchableopacity-2-btn-${String(appointmentKey)}`}>
          <Ionicons name="person" size={16} color={serviceColor} style={styles.personIcon} />
          <Text style={styles.customerName}>{customer.FirstName} {customer.LastName}</Text>
        </TouchableOpacity>
        
        <View style={styles.staffSection}>
          <Text style={styles.staffLabel}>STAFF</Text>
          <Text style={styles.staffName}>{staff.Name}</Text>
        </View>
      </View>
      
      {statusText && (
        <View style={styles.statusSection}>
          <Text style={styles.statusLabel}>STATUS</Text>
          <Text style={statusStyle}>{statusText}</Text>
        </View>
      )}
    </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginVertical: 8,
    marginHorizontal: 16,
    padding: 16,
    flexDirection: 'row',
    elevation: 2,
    borderLeftWidth: 4,
    minHeight: 130,
    overflow: 'hidden',
  },
  leftSection: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingRight: 6,
    width: 98,
    paddingLeft: 16,
    paddingTop: 16,
    paddingBottom: 16,
    marginLeft: -16,
    marginTop: -16,
    marginBottom: -16,
  },
  timeContainer: {
    alignItems: 'flex-start',
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  upcomingText: {
    color: '#fff',
  },
  time: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#000',
  },
  price: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#000',
    marginTop: 8,
  },
  separator: {
    width: 2,
    backgroundColor: '#E0E0E0',
    marginLeft: 0,
    marginRight: 6,
  },
  mainContent: {
    flex: 1,
    paddingLeft: 12,
  },
  serviceSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    marginTop: -2,
  },
  serviceCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: 'transparent',
    marginRight: 8,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#000',
  },
  dividerLine: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginTop: 6,
    marginBottom: 6,
    width: '60%',
  },
  customerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  personIcon: {
    marginRight: 6,
  },
  customerName: {
    fontSize: 14,
    color: '#333',
  },
  staffSection: {
    marginTop: 4,
  },
  staffLabel: {
    fontSize: 10,
    color: '#999',
    fontWeight: 'bold',
    marginBottom: 2,
  },
  staffName: {
    fontSize: 14,
    color: '#333',
  },
  statusSection: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    alignItems: 'flex-end',
  },
  statusLabel: {
    fontSize: 10,
    color: '#999',
    fontWeight: 'bold',
    marginBottom: 2,
  },
  cancelledText: {
    fontSize: 14,
    color: '#F44336',
    fontWeight: '500',
  },
  paidText: {
    fontSize: 14,
    color: '#179C20',
    fontWeight: '500',
  },
  unapprovedText: {
    fontSize: 14,
    color: '#999999',
    fontWeight: '500',
  },
  failedText: {
    fontSize: 14,
    color: '#999999',
    fontWeight: '500',
  },
});

export default AppointmentCard;
