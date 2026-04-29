import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  withTiming,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { setFilters } from '../store/appointmentSlice';
import { fetchServices, fetchStaff } from '../store/createAppointmentSlice';
import { getAppointmentStatusList } from '../api/appointyClient';

const { height: screenHeight } = Dimensions.get('window');

const APPOINTMENT_STATUS_OPTIONS = [
  { id: 'PAID', label: 'Paid', description: 'Fully paid appointments' },
  { id: 'UNPAID', label: 'Unpaid', description: 'Not yet paid' },
  { id: 'CONFIRMED', label: 'Confirmed', description: 'Approved but not paid' },
  { id: 'UNAPPROVED', label: 'Unapproved', description: 'Pending approval' },
  { id: 'FAILED', label: 'Failed', description: 'Payment or booking failed' },
  { id: 'CANCELLED', label: 'Cancelled', description: 'Cancelled appointments' },
];

const CheckboxItem = ({ label, description, checked, onToggle }) => {
  return (
    <TouchableOpacity
      style={styles.checkboxRow}
      onPress={onToggle}
      activeOpacity={0.7}
     testID="filteroverlay-touchableopacity-1-btn">
      <View style={styles.checkboxContainer}>
        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
          {checked && <Ionicons name="checkmark" size={16} color="#000" />}
        </View>
        <View style={styles.checkboxTextContainer}>
          <Text style={styles.checkboxLabel}>{label}</Text>
          {description && (
            <Text style={styles.checkboxDescription}>{description}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const FilterOverlay = ({ visible, onClose }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();

  // Get filter data from Redux
  const filters = useSelector((state) => state.appointments.filters);
  const services = useSelector((state) => state.createAppointment.services);
  const staff = useSelector((state) => state.createAppointment.staff);
  const { token, tenantId } = useSelector((state) => state.auth);

  // Local state for filter selections
  const [selectedServices, setSelectedServices] = useState([]);
  const [selectedStaff, setSelectedStaff] = useState([]);
  const [selectedAppointmentStatus, setSelectedAppointmentStatus] = useState([]);
  const [selectedArrivalStatus, setSelectedArrivalStatus] = useState([]);
  const [arrivalStatusOptions, setArrivalStatusOptions] = useState([]);

  // Active tab state
  const [activeTab, setActiveTab] = useState('service');

  // Load services, staff, and arrival statuses when overlay opens
  useEffect(() => {
    if (visible) {
      if (!services || services.length === 0) {
        dispatch(fetchServices());
      }
      if (!staff || staff.length === 0) {
        dispatch(fetchStaff());
      }
      // Fetch arrival statuses
      fetchArrivalStatuses();
    }
  }, [visible, dispatch, services, staff]);

  const fetchArrivalStatuses = async () => {
    try {
      const statuses = await getAppointmentStatusList(token, tenantId);
      setArrivalStatusOptions(statuses || []);
    } catch (error) {
      console.error('Failed to fetch arrival statuses:', error);
      setArrivalStatusOptions([]);
    }
  };

  // Initialize local state from Redux filters when overlay opens
  useEffect(() => {
    if (visible) {
      setSelectedServices(filters.services || []);
      setSelectedStaff(filters.staff || []);
      setSelectedAppointmentStatus(filters.appointmentStatus || []);
      setSelectedArrivalStatus(filters.arrivalStatus || []);
    }
  }, [visible, filters]);

  const PANEL_HEIGHT = screenHeight * 0.8;

  const translateY = useSharedValue(PANEL_HEIGHT);

  useEffect(() => {
    if (visible) {
      translateY.value = PANEL_HEIGHT;
      translateY.value = withTiming(0, { duration: 300 });
    } else {
      translateY.value = withTiming(PANEL_HEIGHT, { duration: 250 });
    }
  }, [visible, PANEL_HEIGHT]);

  const animateClose = () => {
    translateY.value = withTiming(PANEL_HEIGHT, { duration: 250 });
    setTimeout(() => {
      runOnJS(onClose)();
    }, 250);
  };

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const closeGesture = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = Math.min(PANEL_HEIGHT, e.translationY);
      }
    })
    .onEnd((e) => {
      const shouldClose = e.translationY > 100 || e.velocityY > 500;
      if (shouldClose) {
        runOnJS(animateClose)();
      } else {
        translateY.value = withTiming(0, { duration: 200 });
      }
    });

  const toggleServiceSelection = (serviceId) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const toggleStaffSelection = (staffId) => {
    setSelectedStaff((prev) =>
      prev.includes(staffId)
        ? prev.filter((id) => id !== staffId)
        : [...prev, staffId]
    );
  };

  const toggleAppointmentStatusSelection = (statusId) => {
    setSelectedAppointmentStatus((prev) => {
      const current = prev?.[0];
      return current === statusId ? [] : [statusId];
    });
  };

  const toggleArrivalStatusSelection = (statusId) => {
    setSelectedArrivalStatus((prev) =>
      prev.includes(statusId)
        ? prev.filter((id) => id !== statusId)
        : [...prev, statusId]
    );
  };

  const handleApply = () => {
    dispatch(
      setFilters({
        services: selectedServices,
        staff: selectedStaff,
        appointmentStatus: selectedAppointmentStatus,
        arrivalStatus: selectedArrivalStatus,
      })
    );
    animateClose();
  };

  const handleClearAll = () => {
    setSelectedServices([]);
    setSelectedStaff([]);
    setSelectedAppointmentStatus([]);
    setSelectedArrivalStatus([]);
  };

  const totalFilterCount =
    selectedServices.length +
    selectedStaff.length +
    selectedAppointmentStatus.length +
    selectedArrivalStatus.length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.select({ ios: 'none', android: 'fade' })}
      onRequestClose={animateClose}
    >
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={animateClose}
         testID="filteroverlay-touchableopacity-2-btn"/>
        <GestureDetector gesture={closeGesture}>
          <Animated.View
            style={[
              styles.panel,
              { height: PANEL_HEIGHT, paddingBottom: insets.bottom },
              sheetStyle,
            ]}
          >
            {/* Drag Handle */}
            <View style={styles.dragHandleContainer}>
              <View style={styles.dragHandle} />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Ionicons name="funnel" size={20} color="#fff" />
                <Text style={styles.headerTitle}>Filter By</Text>
                {totalFilterCount > 0 && (
                  <View style={styles.headerBadge}>
                    <Text style={styles.headerBadgeText}>{totalFilterCount}</Text>
                  </View>
                )}
              </View>
              <TouchableOpacity onPress={animateClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} testID="filteroverlay-touchableopacity-3-btn">
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Main Content Area */}
            <View style={styles.mainContent}>
              {/* Sidebar */}
              <View style={styles.sidebar}>
                <TouchableOpacity
                  style={[styles.sidebarTab, activeTab === 'service' && styles.sidebarTabActive]}
                  onPress={() => setActiveTab('service')}
                 testID="filteroverlay-touchableopacity-4-btn">
                  <Text style={[styles.sidebarTabText, activeTab === 'service' && styles.sidebarTabTextActive]}>
                    Service
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sidebarTab, activeTab === 'staff' && styles.sidebarTabActive]}
                  onPress={() => setActiveTab('staff')}
                 testID="filteroverlay-touchableopacity-5-btn">
                  <Text style={[styles.sidebarTabText, activeTab === 'staff' && styles.sidebarTabTextActive]}>
                    Staff
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sidebarTab, activeTab === 'appointmentStatus' && styles.sidebarTabActive]}
                  onPress={() => setActiveTab('appointmentStatus')}
                 testID="filteroverlay-touchableopacity-6-btn">
                  <Text style={[styles.sidebarTabText, activeTab === 'appointmentStatus' && styles.sidebarTabTextActive]}>
                    Appointment Status
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sidebarTab, activeTab === 'arrivalStatus' && styles.sidebarTabActive]}
                  onPress={() => setActiveTab('arrivalStatus')}
                 testID="filteroverlay-touchableopacity-7-btn">
                  <Text style={[styles.sidebarTabText, activeTab === 'arrivalStatus' && styles.sidebarTabTextActive]}>
                    Arrival Status
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Content Area */}
              <ScrollView
                style={styles.contentArea}
                contentContainerStyle={styles.contentAreaContent}
                showsVerticalScrollIndicator={false}
              >
                {activeTab === 'service' && (
                  <>
                    {services && services.length > 0 ? (
                      services.map((service) => (
                        <CheckboxItem
                          key={service.id}
                          label={service.Name || service.title}
                          description={`$${service.price || 0}`}
                          checked={selectedServices.includes(service.id)}
                          onToggle={() => toggleServiceSelection(service.id)}
                        />
                      ))
                    ) : (
                      <Text style={styles.emptyText}>No services available</Text>
                    )}
                  </>
                )}

                {activeTab === 'staff' && (
                  <>
                    {staff && staff.length > 0 ? (
                      staff.map((member) => (
                        <CheckboxItem
                          key={member.id}
                          label={member.name}
                          description={member.email}
                          checked={selectedStaff.includes(member.id)}
                          onToggle={() => toggleStaffSelection(member.id)}
                        />
                      ))
                    ) : (
                      <Text style={styles.emptyText}>No staff members available</Text>
                    )}
                  </>
                )}

                {activeTab === 'appointmentStatus' && (
                  <>
                    {APPOINTMENT_STATUS_OPTIONS.map((status) => (
                      <CheckboxItem
                        key={status.id}
                        label={status.label}
                        description={status.description}
                        checked={selectedAppointmentStatus.includes(status.id)}
                        onToggle={() => toggleAppointmentStatusSelection(status.id)}
                      />
                    ))}
                  </>
                )}

                {activeTab === 'arrivalStatus' && (
                  <>
                    {arrivalStatusOptions && arrivalStatusOptions.length > 0 ? (
                      arrivalStatusOptions.map((status) => (
                        <CheckboxItem
                          key={status.id}
                          label={status.status}
                          description={status.isCustom ? 'Custom status' : ''}
                          checked={selectedArrivalStatus.includes(status.id)}
                          onToggle={() => toggleArrivalStatusSelection(status.id)}
                        />
                      ))
                    ) : (
                      <Text style={styles.emptyText}>No arrival statuses available</Text>
                    )}
                  </>
                )}
              </ScrollView>
            </View>

            {/* Footer Buttons */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.clearButton}
                onPress={handleClearAll}
                activeOpacity={0.7}
               testID="filteroverlay-touchableopacity-8-btn">
                <Ionicons name="close-circle-outline" size={20} color="#fff" />
                <Text style={styles.clearButtonText}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyButton}
                onPress={handleApply}
                activeOpacity={0.7}
               testID="filteroverlay-touchableopacity-9-btn">
                <Text style={styles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  panel: {
    backgroundColor: '#1b1b1e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  dragHandleContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#3a3a3c',
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2c2c2e',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 10,
  },
  headerBadge: {
    backgroundColor: '#03A9F4',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 10,
  },
  headerBadgeText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
  },
  mainContent: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 160,
    backgroundColor: '#0a0a0a',
    borderRightWidth: 1,
    borderRightColor: '#2c2c2e',
  },
  sidebarTab: {
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2c2c2e',
  },
  sidebarTabActive: {
    backgroundColor: '#1b1b1e',
    borderLeftWidth: 3,
    borderLeftColor: '#03A9F4',
  },
  sidebarTabText: {
    fontSize: 14,
    color: '#8a8a8f',
    fontWeight: '500',
  },
  sidebarTabTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#1b1b1e',
  },
  contentAreaContent: {
    paddingVertical: 8,
  },
  checkboxRow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#3a3a3c',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxChecked: {
    backgroundColor: '#03A9F4',
    borderColor: '#03A9F4',
  },
  checkboxTextContainer: {
    flex: 1,
  },
  checkboxLabel: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '500',
  },
  checkboxDescription: {
    fontSize: 13,
    color: '#8a8a8f',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    color: '#8a8a8f',
    textAlign: 'center',
    paddingVertical: 20,
  },
  comingSoonContainer: {
    alignItems: 'center',
    paddingVertical: 30,
    paddingHorizontal: 20,
  },
  comingSoonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#8a8a8f',
    marginTop: 12,
  },
  comingSoonDescription: {
    fontSize: 13,
    color: '#6a6a6f',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#2c2c2e',
    gap: 12,
  },
  clearButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3a3a3c',
    gap: 6,
  },
  clearButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  applyButton: {
    flex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#03A9F4',
  },
  applyButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default FilterOverlay;
