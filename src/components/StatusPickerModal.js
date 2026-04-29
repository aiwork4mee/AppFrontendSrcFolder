import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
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

const StatusPickerModal = ({ visible, onClose, onSelect, statusList, currentStatusId }) => {
  const insets = useSafeAreaInsets();
  const [selectedStatusId, setSelectedStatusId] = useState(currentStatusId);

  useEffect(() => {
    if (visible) {
      setSelectedStatusId(currentStatusId);
    }
  }, [visible, currentStatusId]);

  const PANEL_HEIGHT = 400;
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

  const handleDone = () => {
    if (selectedStatusId !== null) {
      const selectedStatus = statusList.find(s => s.id === selectedStatusId);
      onSelect(selectedStatus);
    }
    animateClose();
  };

  const getStatusColor = (status) => {
    switch (status.status) {
      case 'As Scheduled':
        return '#66CC33';
      case 'No Show':
        return 'rgba(255, 0, 0, 0.5)';
      default:
        return 'transparent';
    }
  };

  const getStatusBorderColor = (status) => {
    switch (status.status) {
      case 'As Scheduled':
        return '#66CC33';
      case 'No Show':
        return '#fff';
      default:
        return '#fff';
    }
  };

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
         testID="statuspickermodal-touchableopacity-1-btn"/>
        <GestureDetector gesture={closeGesture}>
          <Animated.View
            style={[
              styles.panel,
              { height: PANEL_HEIGHT, paddingBottom: insets.bottom },
              sheetStyle,
            ]}
          >
            <View style={styles.dragHandleContainer}>
              <View style={styles.dragHandle} />
            </View>

            <View style={styles.toolbar}>
              <TouchableOpacity onPress={animateClose} testID="statuspickermodal-touchableopacity-2-btn">
                <Text style={styles.toolbarButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.toolbarTitle}>Select Status</Text>
              <TouchableOpacity onPress={handleDone} testID="statuspickermodal-touchableopacity-3-btn">
                <Text style={[styles.toolbarButton, styles.toolbarDoneButton]}>Done</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.statusList}
              contentContainerStyle={styles.statusListContent}
              showsVerticalScrollIndicator={false}
            >
              {statusList && statusList.map((status) => {
                const isSelected = selectedStatusId === status.id;
                const backgroundColor = getStatusColor(status);
                const borderColor = getStatusBorderColor(status);

                return (
                  <TouchableOpacity
                    key={status.id}
                    style={styles.statusItem}
                    onPress={() => setSelectedStatusId(status.id)}
                    activeOpacity={0.7}
                   testID={`statuspickermodal-touchableopacity-4-btn-${String(status?.id ?? status?.Id ?? status?.key ?? status?.orderId ?? status?.OrderId ?? status?.name ?? status?.label ?? status?.value ?? 'item')}`}>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor,
                          borderColor,
                          borderWidth: backgroundColor === 'transparent' ? 1 : 0,
                        },
                      ]}
                    >
                      <Text style={styles.statusText}>{status.status}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark" size={24} color="#03A9F4" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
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
    backgroundColor: '#fff',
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
    backgroundColor: '#d1d1d6',
    borderRadius: 2,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#3a3a3c',
    borderBottomWidth: 1,
    borderBottomColor: '#2c2c2e',
  },
  toolbarButton: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  toolbarDoneButton: {
    fontWeight: '600',
  },
  toolbarTitle: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  statusList: {
    flex: 1,
  },
  statusListContent: {
    paddingVertical: 16,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  statusPill: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 15,
    minWidth: 150,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
});

export default StatusPickerModal;
