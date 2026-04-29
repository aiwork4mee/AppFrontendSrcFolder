import React, { useEffect, useLayoutEffect } from 'react';
import { View, FlatList, StyleSheet, ImageBackground, Text, TouchableOpacity, Image } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { resolveServiceColor } from '../utils/serviceColor';

const GroupAppointmentScreen = ({ route, navigation }) => {
  const dispatch = useDispatch();
  const { customBackgroundUri } = useSelector((state) => state.background);
  const insets = useSafeAreaInsets();
  const { appointments } = route.params;
  const serviceColor = resolveServiceColor(appointments?.[0]);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: '',
      headerTransparent: true,
      headerStyle: { backgroundColor: 'transparent' },
      headerTintColor: '#fff',
      headerBackTitle: '',
      headerBackTitleVisible: false,
      headerBackButtonDisplayMode: 'minimal',
    });
  }, [navigation, serviceColor]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const baseAppointment = appointments?.[0] || {};
  const serviceName =
    baseAppointment?.serviceName ||
    baseAppointment?.Service?.Name ||
    baseAppointment?.service?.name ||
    'Unknown Service';
  const startTimeRaw =
    baseAppointment?.appointmentStartTime ||
    baseAppointment?.AppointmentStartTime ||
    baseAppointment?.StartTime ||
    baseAppointment?.startTime;
  const endTimeRaw =
    baseAppointment?.appointmentEndTime ||
    baseAppointment?.AppointmentEndTime ||
    baseAppointment?.EndTime ||
    baseAppointment?.endTime;
  const toDisplayTime = (value) => {
    if (!value) return '--:--';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--:--';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase();
  };
  const timeFrameText = `${toDisplayTime(startTimeRaw)} - ${toDisplayTime(endTimeRaw)}`;
  const toDisplayDate = (value) => {
    if (!value) return '--';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--';
    return date.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };
  const dateText = toDisplayDate(startTimeRaw);
  const tintOverlayColor = `${serviceColor}26`; // ~15% opacity

  const getCustomerName = (appointment) => {
    const customer = appointment?.Customer || appointment?.customer || {};
    const directName =
      appointment?.customerName ||
      appointment?.CustomerName ||
      customer?.Name ||
      customer?.name ||
      '';
    if (directName && String(directName).trim()) return String(directName).trim();

    const firstName =
      customer?.FirstName ||
      customer?.firstName ||
      appointment?.customerFirstName ||
      '';
    const lastName =
      customer?.LastName ||
      customer?.lastName ||
      appointment?.customerLastName ||
      '';
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || 'Unknown Customer';
  };

  const getCustomerUsername = (appointment) => {
    const customer = appointment?.Customer || appointment?.customer || {};
    return (
      appointment?.customerUserName ||
      appointment?.CustomerUserName ||
      appointment?.userName ||
      appointment?.UserName ||
      customer?.userName ||
      customer?.UserName ||
      customer?.Email ||
      customer?.email ||
      ''
    );
  };

  const getStatusMeta = (appointment) => {
    const isCancelled = !!(appointment?.isCancelled ?? appointment?.IsCancelled);
    const isPaid = !!(appointment?.isPaid ?? appointment?.IsPaid);
    const isApproved =
      appointment?.isApproved !== undefined
        ? appointment.isApproved
        : (appointment?.IsApproved !== undefined ? appointment.IsApproved : true);
    const isFailed = !!(appointment?.isFailed ?? appointment?.IsFailed);

    let statusText = null;
    let statusStyle = styles.unapprovedText;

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

    return { statusText, statusStyle };
  };

  const renderItem = ({ item }) => {
    const customerName = getCustomerName(item);
    const customerUsername = getCustomerUsername(item);
    const customerProfileImage = item?.customerProfileImage;
    const { statusText, statusStyle } = getStatusMeta(item);

    const handlePress = () => {
      const orderId = item?.orderId || item?.OrderId || item?.order_id;
      if (orderId) {
        navigation.navigate('AppointmentDetail', {
          orderId,
          appointmentFromFeed: item,
        });
      }
    };

    return (
      <TouchableOpacity onPress={handlePress} activeOpacity={0.7} testID={`groupappointmentscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.customerCard}>
          <View style={styles.customerLeftSection}>
            <View style={styles.customerIconWrap}>
              {customerProfileImage ? (
                <Image source={{ uri: customerProfileImage }} style={styles.customerAvatarImage} />
              ) : (
                <Ionicons name="person" size={18} color={serviceColor} />
              )}
            </View>
            <View style={styles.customerMeta}>
              <Text style={styles.customerNameText} numberOfLines={1}>
                {customerName}
              </Text>
              {!!customerUsername && (
                <Text style={styles.customerUsernameText} numberOfLines={1}>
                  {customerUsername}
                </Text>
              )}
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

  return (
    <View style={styles.container}>
      <ImageBackground source={backgroundSource} style={styles.bg} resizeMode="cover">
        <View style={styles.backgroundDim} />
        <View style={[styles.colorTint, { backgroundColor: tintOverlayColor }]} />
        <FlatList
          data={appointments}
          keyExtractor={(item) => String(item.Id || item.id || item.appointmentId || item.OrderId || item.orderId)}
          renderItem={renderItem}
          contentContainerStyle={{ paddingTop: insets.top + 52, paddingBottom: 16 }}
          ListHeaderComponent={(
            <View style={styles.referenceHeader}>
              <Text style={styles.referenceLabel}>SERVICE</Text>
              <Text style={styles.referenceValue}>{serviceName}</Text>
              <Text style={styles.referenceLabel}>TIME</Text>
              <Text style={styles.referenceValue}>{timeFrameText}</Text>
              <Text style={styles.referenceLabel}>DATE</Text>
              <Text style={styles.referenceValue}>{dateText}</Text>
            </View>
          )}
        />
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  bg: { flex: 1 },
  backgroundDim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.12)',
  },
  colorTint: {
    ...StyleSheet.absoluteFillObject,
  },
  referenceHeader: {
    marginHorizontal: 16,
    marginTop: 0,
    marginBottom: 10,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  referenceLabel: {
    fontSize: 12,
    color: '#E2E2E2',
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  referenceValue: {
    fontSize: 20,
    color: '#FFFFFF',
    marginBottom: 14,
    fontWeight: '700',
  },
  customerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginVertical: 8,
    marginHorizontal: 16,
    padding: 16,
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerLeftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    paddingRight: 12,
  },
  customerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(3, 169, 244, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  customerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  customerMeta: {
    flexShrink: 1,
  },
  customerNameText: {
    fontSize: 15,
    color: '#1F2933',
    fontWeight: '600',
  },
  customerUsernameText: {
    marginTop: 2,
    fontSize: 12,
    color: '#66717B',
  },
  statusSection: {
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

export default GroupAppointmentScreen;
