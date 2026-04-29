import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { resolveServiceColor } from '../utils/serviceColor';

const formatStatusTime = (statusText, value) => {
  const compactStatusText = statusText === 'Rescheduled' ? 'Resched.' : statusText;
  if (!value) return compactStatusText;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return compactStatusText;

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase();

  if (sameDay(dt, today)) return `${compactStatusText}: Today @ ${timeStr}`;
  if (sameDay(dt, yesterday)) return `${compactStatusText}: Yesterday @ ${timeStr}`;

  const dateStr = dt.toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' });
  return `${compactStatusText}: ${dateStr} @ ${timeStr}`;
};

const BookingAppointmentCard = ({ appointment, onPress }) => {
  const { currencySymbol } = useSelector((state) => state.business);

  const startTime =
    appointment?.appointmentStartTime ||
    appointment?.AppointmentStartTime ||
    appointment?.StartTime ||
    appointment?.startTime;

  const serviceName = appointment?.serviceName || appointment?.ServiceName || appointment?.service?.name || 'Unknown Service';
  const customerFirstName = appointment?.customerFirstName || appointment?.CustomerFirstName || appointment?.customer?.firstName || '';
  const customerLastName = appointment?.customerLastName || appointment?.CustomerLastName || appointment?.customer?.lastName || '';
  const staffName = appointment?.staffName || appointment?.StaffName || appointment?.staff?.name || 'Unknown Staff';

  const costRaw = appointment?.cost ?? appointment?.Cost ?? 0;
  const cost = Number(costRaw || 0);
  const serviceColor = resolveServiceColor(appointment, '#638EDE');

  const isCancelled = !!(appointment?.isCancelled ?? appointment?.IsCancelled);
  const isRescheduled = !!(appointment?.isRescheduled ?? appointment?.IsRescheduled);
  const isApprovedRaw = appointment?.isApproved ?? appointment?.IsApproved;
  const isApproved = isApprovedRaw === undefined ? true : !!isApprovedRaw;
  const isFailed = !!(appointment?.isFailed ?? appointment?.IsFailed);
  const isPaid = !!(appointment?.isPaid ?? appointment?.IsPaid);

  let statusText = 'Booking';
  let statusStyle = styles.unapprovedText;
  if (isRescheduled) {
    statusText = 'Rescheduled';
    statusStyle = styles.unapprovedText;
  }
  if (!isApproved) {
    statusText = 'Unapproved';
    statusStyle = styles.unapprovedText;
  }
  if (isFailed && !isApproved) {
    statusText = 'Failed';
    statusStyle = styles.failedText;
  }
  if (isPaid) {
    statusText = 'Paid';
    statusStyle = styles.paidText;
  }
  if (isCancelled) {
    statusText = 'Cancelled';
    statusStyle = styles.cancelledText;
  }

  const bookingTime = appointment?.appointmentBookingTime || appointment?.AppointmentBookingTime;
  const lastActivity = appointment?.lastActivityDateTime || appointment?.LastActivityDateTime;
  const statusTime = statusText === 'Booking' ? bookingTime || lastActivity : lastActivity || bookingTime;
  const customerName = `${customerFirstName} ${customerLastName}`.trim() || 'Unknown';

  const appointmentKey =
    appointment?.orderId ||
    appointment?.OrderId ||
    appointment?.order_id ||
    appointment?.id ||
    appointment?.Id ||
    'item';

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      testID={`bookingappointmentcard-touchableopacity-1-btn-${String(appointmentKey)}`}
    >
      <View style={[styles.container, { borderLeftColor: serviceColor }]}>
        <View style={styles.leftSection}>
          <Text style={styles.date}>
            {startTime
              ? new Date(startTime).toLocaleDateString([], {
                  day: '2-digit',
                  month: 'long',
                }).toUpperCase()
              : 'UNKNOWN'}
          </Text>
          <Text style={styles.time}>
            {startTime
              ? new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toUpperCase()
              : '--:--'}
          </Text>
          {cost > 0 ? (
            <Text style={styles.price}>
              {currencySymbol}
              {cost.toFixed(2)}
            </Text>
          ) : (
            <Text style={styles.price}>-</Text>
          )}
        </View>

        <View style={styles.separator} />

        <View style={styles.mainContent}>
          <View style={styles.serviceSection}>
            <View style={[styles.serviceCircle, { borderColor: serviceColor }]} />
            <Text style={styles.serviceName}>{serviceName}</Text>
          </View>

          <View style={styles.dividerLine} />

          <View style={styles.customerSection}>
            <Ionicons name="person" size={16} color={serviceColor} style={styles.personIcon} />
            <Text style={styles.customerName}>{customerName}</Text>
          </View>

          <View style={styles.staffSection}>
            <Text style={styles.staffLabel}>STAFF</Text>
            <Text style={styles.staffName}>{staffName}</Text>
          </View>

          <Text style={styles.activityText} numberOfLines={1}>
            {formatStatusTime(statusText, statusTime)}
          </Text>
        </View>

        <View style={styles.statusSection}>
          <Text style={statusStyle}>{statusText}</Text>
        </View>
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
    minHeight: 150,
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
  date: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2B3137',
    letterSpacing: 0.2,
  },
  time: {
    fontSize: 14,
    fontWeight: '400',
    color: '#9AA1A9',
    marginTop: -2,
  },
  price: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#22262B',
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
    paddingRight: 14,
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
    width: '70%',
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
    marginTop: 2,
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
  activityText: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    fontSize: 14,
    color: '#8F959C',
    textAlign: 'right',
    maxWidth: '92%',
  },
  statusSection: {
    position: 'absolute',
    top: 14,
    right: 16,
    alignItems: 'flex-end',
  },
  cancelledText: {
    fontSize: 18,
    color: '#F44336',
    fontWeight: '300',
  },
  paidText: {
    fontSize: 18,
    color: '#179C20',
    fontWeight: '300',
  },
  unapprovedText: {
    fontSize: 18,
    color: '#999999',
    fontWeight: '300',
  },
  failedText: {
    fontSize: 18,
    color: '#999999',
    fontWeight: '300',
  },
});

export default BookingAppointmentCard;
