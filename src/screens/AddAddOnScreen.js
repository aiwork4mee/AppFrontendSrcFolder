import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ImageBackground,
  Platform,
  ActionSheetIOS,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const ADDON_TYPES = [
  { label: 'SINGLE SELECTION', value: 'RADIO' },
  { label: 'MULTIPLE SELECTION', value: 'CHECK BOX' },
];

const ATTACH_ON_OPTIONS = [
  { label: 'Show multiple times for every selected service.', value: 'Appointment' },
  { label: 'Show once per order.', value: 'Order' },
];

const AddAddOnScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { customBackgroundUri } = useSelector((state) => state.background);

  const editMode = route.params?.editMode || false;
  const existingAddOn = route.params?.addOn || null;

  const [title, setTitle] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedTypeLabel, setSelectedTypeLabel] = useState('');
  const [attachOn, setAttachOn] = useState('Appointment');
  const [selectedServices, setSelectedServices] = useState([]);
  const [isAllServicesSelected, setIsAllServicesSelected] = useState(true);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [items, setItems] = useState([
    { title: '', cost: '' },
    { title: '', cost: '' },
  ]);

  useEffect(() => {
    if (editMode && existingAddOn) {
      setTitle(existingAddOn.title || '');
      setSelectedType(existingAddOn.type || '');
      setAttachOn(existingAddOn.attachOn || 'Appointment');

      const typeOption = ADDON_TYPES.find(t => t.value === existingAddOn.type);
      setSelectedTypeLabel(typeOption?.label || existingAddOn.type);

      if (existingAddOn.serviceIds && existingAddOn.serviceIds.length > 0) {
        if (existingAddOn.serviceIds[0] === 0) {
          setIsAllServicesSelected(true);
          setSelectedServices([]);
        } else {
          setIsAllServicesSelected(false);
          setSelectedServices(existingAddOn.serviceIds);
        }
      }

      if (existingAddOn.items && existingAddOn.items.length > 0) {
        setItems(existingAddOn.items.map(item => ({
          title: item.title || '',
          cost: item.cost?.toString() || ''
        })));
      }
    }
  }, [editMode, existingAddOn]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleSave = () => {
    if (!selectedType) {
      Alert.alert('Error', 'Please select a type');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter add-on name');
      return;
    }
    if (!isAllServicesSelected && selectedServices.length === 0) {
      Alert.alert('Error', 'Please select at least one service');
      return;
    }

    const formattedItems = items
      .map(item => ({
        title: item.title?.trim() || '',
        cost: parseFloat(item.cost)
      }))
      .filter(item => item.title.length > 0 && !Number.isNaN(item.cost));

    if (formattedItems.length === 0) {
      Alert.alert('Error', 'Please add at least one option');
      return;
    }

    const hasInvalidCost = formattedItems.some(item => item.cost <= 0);
    if (hasInvalidCost) {
      Alert.alert('Error', 'Please enter a valid cost for each option');
      return;
    }

    if (selectedType === 'RADIO' && formattedItems.length < 2) {
      Alert.alert('Error', 'Please add at least two options for single selection');
      return;
    }

    const addOnData = {
      ...(editMode && { id: existingAddOn.id }),
      title: title.trim(),
      type: selectedType,
      attachOn: attachOn,
      serviceIds: isAllServicesSelected ? [0] : selectedServices,
      items: formattedItems,
      priority: existingAddOn?.priority || 1,
    };

    if (route.params?.onSave) {
      route.params.onSave(addOnData, editMode);
    }
    navigation.goBack();
  };

  const handleAddItem = () => {
    setItems([...items, { title: '', cost: '' }]);
  };

  const handleRemoveItem = (index) => {
    if (items.length > 2) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const handleTypePress = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', ...ADDON_TYPES.map(t => t.label)],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex > 0) {
            const selectedOption = ADDON_TYPES[buttonIndex - 1];
            setSelectedType(selectedOption.value);
            setSelectedTypeLabel(selectedOption.label);
          }
        }
      );
    } else {
      setShowTypeModal(true);
    }
  };

  const handleTypeSelect = (type) => {
    setSelectedType(type.value);
    setSelectedTypeLabel(type.label);
    setShowTypeModal(false);
  };

  const handleServiceSelection = () => {
    navigation.navigate('SelectMultipleServices', {
      selectedServices: selectedServices,
      isAllSelected: isAllServicesSelected,
      onServicesSelected: (services, isAllSelected) => {
        setSelectedServices(services);
        setIsAllServicesSelected(isAllSelected);
      },
    });
  };

  const getServiceButtonText = () => {
    if (isAllServicesSelected) {
      return 'ASK ON ALL SERVICES';
    }
    if (selectedServices.length === 0) {
      return 'SELECT SERVICES';
    }
    return `ASK ON ${selectedServices.length} SERVICE${selectedServices.length > 1 ? 'S' : ''}`;
  };

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="addaddonscreen-touchableopacity-1-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add-On</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveButton} testID="addaddonscreen-touchableopacity-2-btn">
            <Text style={styles.saveButtonText}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {/* Type Field */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="list-outline" size={18} color="#666" />
            </View>
            <TouchableOpacity style={styles.fieldInput} onPress={handleTypePress} testID="addaddonscreen-touchableopacity-3-btn">
              <Text style={selectedTypeLabel ? styles.fieldValue : styles.fieldPlaceholder}>
                {selectedTypeLabel || 'SELECT TYPE'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Add-On Name */}
          <View style={styles.fieldContainer}>
            <TextInput
              style={styles.fieldNameInput}
              placeholder="Add-on name"
              placeholderTextColor="#999"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          {/* Service Selection */}
          <TouchableOpacity style={styles.serviceContainer} onPress={handleServiceSelection} testID="addaddonscreen-touchableopacity-4-btn">
            <Text style={styles.serviceText}>{getServiceButtonText()}</Text>
          </TouchableOpacity>

          {/* Option/Cost Pairs */}
          {items.map((item, index) => (
            <View key={index} style={styles.itemRow}>
              <TextInput
                style={styles.itemOptionInput}
                placeholder="Option"
                placeholderTextColor="#999"
                value={item.title}
                onChangeText={(value) => handleItemChange(index, 'title', value)}
              />
              <TextInput
                style={styles.itemCostInput}
                placeholder="Cost"
                placeholderTextColor="#999"
                value={item.cost}
                onChangeText={(value) => handleItemChange(index, 'cost', value)}
                keyboardType="numeric"
              />
              {index === 0 ? (
                <TouchableOpacity style={styles.iconButton} onPress={handleAddItem} testID={`addaddonscreen-touchableopacity-5-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
                  <Ionicons name="add" size={24} color="#03A9F4" />
                </TouchableOpacity>
              ) : index > 1 ? (
                <TouchableOpacity style={styles.iconButton} onPress={() => handleRemoveItem(index)} testID={`addaddonscreen-touchableopacity-6-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
                  <Ionicons name="remove" size={24} color="#F44336" />
                </TouchableOpacity>
              ) : (
                <View style={styles.iconButton} />
              )}
            </View>
          ))}

          {/* What happens when multiple services are selected */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>What happens when multiple services are selected</Text>

            {ATTACH_ON_OPTIONS.map((option, index) => (
              <TouchableOpacity
                key={option.value}
                style={[styles.optionButton, index === ATTACH_ON_OPTIONS.length - 1 && styles.lastOption]}
                onPress={() => setAttachOn(option.value)}
                activeOpacity={0.7}
               testID={`addaddonscreen-touchableopacity-7-btn-${String(option?.id ?? option?.Id ?? option?.key ?? option?.orderId ?? option?.OrderId ?? option?.name ?? option?.label ?? option?.value ?? index ?? 'item')}`}>
                <Text style={[styles.optionText, attachOn === option.value && styles.optionTextActive]}>
                  {option.label}
                </Text>
                {attachOn === option.value && (
                  <Ionicons name="checkmark-circle" size={20} color="#03A9F4" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Android Type Modal */}
        {Platform.OS === 'android' && (
          <Modal
            visible={showTypeModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowTypeModal(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowTypeModal(false)}
             testID="addaddonscreen-touchableopacity-8-btn">
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select Type</Text>
                  <TouchableOpacity onPress={() => setShowTypeModal(false)} testID="addaddonscreen-touchableopacity-9-btn">
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                {ADDON_TYPES.map((type, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.modalOption}
                    onPress={() => handleTypeSelect(type)}
                   testID={`addaddonscreen-touchableopacity-10-btn-${String(type?.id ?? type?.Id ?? type?.key ?? type?.orderId ?? type?.OrderId ?? type?.name ?? type?.label ?? type?.value ?? index ?? 'item')}`}>
                    <Text style={styles.modalOptionText}>{type.label}</Text>
                    {selectedType === type.value && (
                      <Ionicons name="checkmark" size={24} color="#03A9F4" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          </Modal>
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
  header: {
    height: 100,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
  },
  saveButton: {
    padding: 4,
  },
  saveButtonText: {
    fontSize: 17,
    color: '#03A9F4',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  fieldContainer: {
    backgroundColor: '#F0F0F0',
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 50,
  },
  fieldIconContainer: {
    marginRight: 12,
  },
  fieldInput: {
    flex: 1,
    paddingVertical: 12,
  },
  fieldValue: {
    fontSize: 15,
    color: '#333',
  },
  fieldPlaceholder: {
    fontSize: 15,
    color: '#999',
  },
  fieldNameInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    paddingVertical: 12,
  },
  serviceContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  serviceText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemOptionInput: {
    backgroundColor: '#F0F0F0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#333',
    marginRight: 8,
    minWidth: 120,
  },
  itemCostInput: {
    backgroundColor: '#F0F0F0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#333',
    marginRight: 8,
    minWidth: 80,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  lastOption: {
    borderBottomWidth: 0,
  },
  optionText: {
    fontSize: 15,
    color: '#666',
  },
  optionTextActive: {
    color: '#03A9F4',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#333',
  },
});

export default AddAddOnScreen;
