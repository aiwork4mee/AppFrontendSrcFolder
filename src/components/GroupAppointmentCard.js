import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { resolveServiceColor } from '../utils/serviceColor';

const GroupAppointmentCard = ({ group }) => {
  const navigation = useNavigation();
  const { currencySymbol } = useSelector((state) => state.business);

  // Use the first appointment for shared details
  const baseApp = group.appointments[0];
  
  const startTime = group.appointmentStartTime;
  const serviceName = group.serviceName || 'Unknown Service';
  const staffName = group.staffName || 'Unknown Staff';
  const serviceColor = resolveServiceColor(group);
  
  // Display base cost of one unit
  const cost = baseApp.cost || baseApp.price || baseApp.Cost || '0';

  // Check if upcoming
  const now = new Date();
  const appointmentTime = new Date(startTime);
  const isUpcoming = appointmentTime > now;

  const handlePress = () => {
    navigation.navigate('GroupAppointment', { 
      groupKey: group.groupKey,
      appointments: group.appointments
    });
  };

  const getCustomerName = (apt) => {
    if (!apt) return '';

    const customerObj = apt.Customer || apt.customer || {};
    const directName =
      apt.customerName ||
      apt.CustomerName ||
      customerObj.Name ||
      customerObj.name ||
      '';
    if (directName && String(directName).trim()) {
      return String(directName).trim();
    }

    const firstName =
      customerObj.FirstName ||
      customerObj.firstName ||
      apt.customerFirstName ||
      '';
    const lastName =
      customerObj.LastName ||
      customerObj.lastName ||
      apt.customerLastName ||
      '';

    return `${firstName} ${lastName}`.trim();
  };

  const isCancelledAppointment = (apt) => !!(apt?.isCancelled ?? apt?.IsCancelled);

  const peopleCount = (group?.appointments || []).reduce((sum, apt) => {
    if (isCancelledAppointment(apt)) return sum;
    const qty = Number(apt?.quantity ?? apt?.Quantity ?? 1);
    return sum + (Number.isFinite(qty) ? qty : 1);
  }, 0);
  const allCustomerNames = (group?.appointments || [])
    .map((apt) => getCustomerName(apt))
    .filter(Boolean);
  const uniqueCustomerNames = [...new Set(allCustomerNames)];
  const activeCustomerNames = (group?.appointments || [])
    .filter((apt) => !isCancelledAppointment(apt))
    .map((apt) => getCustomerName(apt))
    .filter(Boolean);
  const activeUniqueCustomerNames = [...new Set(activeCustomerNames)];
  const singleActiveCustomerName = activeUniqueCustomerNames.length === 1 ? activeUniqueCustomerNames[0] : '';
  const singleCustomerName = uniqueCustomerNames.length === 1 ? uniqueCustomerNames[0] : '';

  let titleText = `People(${peopleCount})`;
  if (singleActiveCustomerName) {
    titleText = singleActiveCustomerName;
  } else if (singleCustomerName) {
    titleText = `${singleCustomerName}(${peopleCount})`;
  }

  const groupKey = group.groupKey || group.id || group.Id || startTime || 'item';

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.7}
      testID={`groupappointmentcard-touchableopacity-1-btn-${String(groupKey)}`}
    >
      <View style={[styles.container, { borderLeftColor: serviceColor }]}>
        <View style={[
          styles.leftSection, 
          isUpcoming && { backgroundColor: serviceColor }
        ]}>
          <Text style={[
            styles.time, 
            isUpcoming && styles.upcomingText
          ]}>
            {startTime ? new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).toLowerCase() : 'Unknown Time'}
          </Text>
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
            <Text style={styles.serviceName}>{serviceName}</Text>
          </View>
          
          <View style={styles.dividerLine} />
          
          <View style={styles.customerSection}>
            <Ionicons name="people" size={16} color={serviceColor} style={styles.personIcon} />
            <Text style={styles.groupTitle}>{titleText}</Text>
          </View>
          
          <View style={styles.staffSection}>
            <Text style={styles.staffLabel}>STAFF</Text>
            <Text style={styles.staffName}>{staffName}</Text>
          </View>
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
    minHeight: 130,
    overflow: 'hidden',
  },
  leftSection: {
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingRight: 6,
    width: 90,
    paddingLeft: 16,
    paddingTop: 16,
    paddingBottom: 16,
    marginLeft: -16,
    marginTop: -16,
    marginBottom: -16,
  },
  time: {
    fontSize: 16,
    fontWeight: 'normal',
    color: '#000',
    marginTop: -2,
  },
  upcomingText: {
    color: '#fff',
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
  groupTitle: {
    fontSize: 14,
    color: '#333',
    fontWeight: 'bold',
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
});

export default GroupAppointmentCard;
