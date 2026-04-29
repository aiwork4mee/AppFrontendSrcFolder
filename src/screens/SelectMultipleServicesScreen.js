import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { fetchServices } from '../store/createAppointmentSlice';
import { resolveServiceColor } from '../utils/serviceColor';

const SelectMultipleServicesScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { services } = useSelector((s) => s.createAppointment);

  // Get params
  const initialSelectedServices = route.params?.selectedServices || [];
  const initialIsAllSelected = route.params?.isAllSelected || false;
  const onServicesSelected = route.params?.onServicesSelected;

  const [selectedServiceIds, setSelectedServiceIds] = useState(initialSelectedServices);
  const [isAllSelected, setIsAllSelected] = useState(initialIsAllSelected);

  useEffect(() => {
    if (!services || services.length === 0) {
      dispatch(fetchServices());
    }
  }, [dispatch]);

  const handleSelectAll = () => {
    if (isAllSelected) {
      // Deselect all
      setIsAllSelected(false);
      setSelectedServiceIds([]);
    } else {
      // Select all
      setIsAllSelected(true);
      setSelectedServiceIds([]);
    }
  };

  const handleToggleService = (serviceId) => {
    if (isAllSelected) {
      // If "Select All" is active, deselecting one service means
      // we need to select all OTHER services individually
      setIsAllSelected(false);
      const allServiceIds = services.map(s => s.id || s.Id).filter(id => id !== serviceId);
      setSelectedServiceIds(allServiceIds);
    } else {
      // Normal toggle behavior
      if (selectedServiceIds.includes(serviceId)) {
        const newSelected = selectedServiceIds.filter(id => id !== serviceId);
        setSelectedServiceIds(newSelected);

        // If no services selected, default back to "Select All"
        if (newSelected.length === 0) {
          setIsAllSelected(true);
        }
      } else {
        const newSelected = [...selectedServiceIds, serviceId];
        setSelectedServiceIds(newSelected);

        // If all services are now selected, switch to "Select All" mode
        if (newSelected.length === services.length) {
          setIsAllSelected(true);
          setSelectedServiceIds([]);
        }
      }
    }
  };

  const handleDone = () => {
    if (onServicesSelected) {
      onServicesSelected(selectedServiceIds, isAllSelected);
    }
    navigation.goBack();
  };

  const isServiceSelected = (serviceId) => {
    if (isAllSelected) return true;
    return selectedServiceIds.includes(serviceId);
  };

  const renderItem = ({ item, index }) => {
    const serviceId = item.id || item.Id;
    const isSelected = isServiceSelected(serviceId);
    const isLastItem = index === services.length - 1;
    const serviceColor = resolveServiceColor(item);

    return (
      <TouchableOpacity
        style={[styles.row, isLastItem && styles.lastRow]}
        onPress={() => handleToggleService(serviceId)}
        activeOpacity={0.7}
       testID={`selectmultipleservicesscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
        <View style={styles.info}>
          <View style={styles.titleRow}>
            <View style={[styles.serviceDot, { backgroundColor: serviceColor }]} />
            <Text style={styles.title}>{item.title || item.Name}</Text>
          </View>
          <Text style={styles.subtitle}>
            Duration: {item.durationInMinutes || item.DurationInMinutes || item.duration || 0}m
          </Text>
        </View>
        <View style={styles.checkbox}>
          {isSelected ? (
            <Ionicons name="checkmark-circle" size={24} color={serviceColor} />
          ) : (
            <Ionicons name="ellipse-outline" size={24} color="#999" />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="selectmultipleservicesscreen-touchableopacity-2-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Services</Text>
          <TouchableOpacity onPress={handleDone} style={styles.doneButton} testID="selectmultipleservicesscreen-touchableopacity-3-btn">
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* Service List with Select All */}
      <View style={styles.listContainer}>
        {/* Select All Option */}
        <TouchableOpacity
          style={styles.selectAllButton}
          onPress={handleSelectAll}
          activeOpacity={0.7}
         testID="selectmultipleservicesscreen-touchableopacity-4-btn">
          <Text style={[styles.selectAllText, isAllSelected && styles.selectAllTextActive]}>
            Select All Services
          </Text>
        </TouchableOpacity>

        {/* Service List */}
        <FlatList
          data={services}
          keyExtractor={(s, i) => String(s.id || s.Id || i)}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  doneButton: {
    padding: 4,
  },
  doneButtonText: {
    fontSize: 17,
    color: '#03A9F4',
    fontWeight: '600',
  },
  listContainer: {
    flex: 1,
  },
  selectAllButton: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  selectAllText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
  },
  selectAllTextActive: {
    color: '#03A9F4',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  info: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  serviceDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  subtitle: {
    fontSize: 13,
    color: '#666',
  },
  checkbox: {
    marginLeft: 12,
  },
});

export default SelectMultipleServicesScreen;
