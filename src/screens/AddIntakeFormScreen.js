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
  Switch,
  Platform,
  ActionSheetIOS,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

const INTAKE_FORM_TYPES = [
  { label: 'HEADING', value: 'HEADING' },
  { label: 'TEXT', value: 'TEXT' },
  { label: 'MULTIPLE SELECTION', value: 'CHECK BOX' },
  { label: 'SINGLE SELECTION', value: 'LIST' },
  { label: 'NUMBER', value: 'NUMBER' },
  { label: 'DATE', value: 'DATE' },
  { label: 'ADDRESS', value: 'ADDRESS' },
];

const AddIntakeFormScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { customBackgroundUri } = useSelector((state) => state.background);

  // Check if we're in edit mode
  const editMode = route.params?.editMode || false;
  const existingForm = route.params?.form || null;
  const formIndex = route.params?.formIndex || -1;

  const [fieldName, setFieldName] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [selectedTypeLabel, setSelectedTypeLabel] = useState('');
  const [isRequired, setIsRequired] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [selectedServices, setSelectedServices] = useState([]);
  const [isAllServicesSelected, setIsAllServicesSelected] = useState(true);
  const [options, setOptions] = useState(['', '']);

  const typeNeedsOptions = selectedType === 'LIST' || selectedType === 'RADIO';

  const normalizeOptionsForEdit = (rawOptions) => {
    if (!Array.isArray(rawOptions)) return ['', ''];
    const next = rawOptions.map((o) => (o ?? '').toString());
    while (next.length < 2) next.push('');
    return next;
  };

  const applyTypeSelection = (selectedOption) => {
    setSelectedType(selectedOption.value);
    setSelectedTypeLabel(selectedOption.label);

    const needsOptions = selectedOption.value === 'LIST' || selectedOption.value === 'RADIO';
    if (needsOptions) {
      setOptions((prev) => {
        const next = Array.isArray(prev) ? [...prev] : ['', ''];
        while (next.length < 2) next.push('');
        return next;
      });
    }
  };

  useEffect(() => {
    if (editMode && existingForm) {
      setFieldName(existingForm.name || '');
      setSelectedType(existingForm.type || '');
      setIsRequired(existingForm.isRequired || false);

      // Set the display label
      const typeOption = INTAKE_FORM_TYPES.find(t => t.value === existingForm.type);
      setSelectedTypeLabel(typeOption?.label || existingForm.type);
      setOptions(normalizeOptionsForEdit(existingForm.options));

      // Set service selection
      if (existingForm.serviceIds && existingForm.serviceIds.length > 0) {
        if (existingForm.serviceIds[0] === 0) {
          setIsAllServicesSelected(true);
          setSelectedServices([]);
        } else {
          setIsAllServicesSelected(false);
          setSelectedServices(existingForm.serviceIds);
        }
      }
    }
  }, [editMode, existingForm]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleSave = () => {
    // Validation
    if (!selectedType) {
      Alert.alert('Error', 'Please select a type');
      return;
    }
    if (!fieldName.trim()) {
      Alert.alert('Error', 'Please enter field name');
      return;
    }
    if (!isAllServicesSelected && selectedServices.length === 0) {
      Alert.alert('Error', 'Please select at least one service');
      return;
    }

    const formattedOptions = typeNeedsOptions
      ? options.map((o) => o.trim()).filter((o) => o.length > 0)
      : [];

    if (typeNeedsOptions && formattedOptions.length < 2) {
      Alert.alert('Error', 'Please add at least two options for single selection');
      return;
    }

    const formData = {
      ...(editMode && existingForm?.id != null ? { id: existingForm.id } : {}),
      name: fieldName.trim(),
      type: selectedType,
      isRequired: isRequired,
      serviceIds: isAllServicesSelected ? [0] : selectedServices,
      options: formattedOptions
    };

    // Return the form data to the previous screen
    if (route.params?.onSave) {
      route.params.onSave(formData, editMode, formIndex);
    }
    navigation.goBack();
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

  const handleTypePress = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', ...INTAKE_FORM_TYPES.map(t => t.label)],
          cancelButtonIndex: 0,
        },
        (buttonIndex) => {
          if (buttonIndex > 0) {
            const selectedOption = INTAKE_FORM_TYPES[buttonIndex - 1];
            applyTypeSelection(selectedOption);
          }
        }
      );
    } else {
      setShowTypeModal(true);
    }
  };

  const handleTypeSelect = (type) => {
    applyTypeSelection(type);
    setShowTypeModal(false);
  };

  const handleAddOption = () => {
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOption = (indexToRemove) => {
    setOptions((prev) => {
      if (!Array.isArray(prev) || prev.length <= 2) return prev;
      return prev.filter((_, i) => i !== indexToRemove);
    });
  };

  const handleOptionChange = (index, value) => {
    setOptions((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="addintakeformscreen-touchableopacity-1-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Intake-Form</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveButton} testID="addintakeformscreen-touchableopacity-2-btn">
            <Text style={styles.saveButtonText}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
          {/* Type Field */}
          <View style={styles.fieldContainer}>
            <View style={styles.fieldIconContainer}>
              <Ionicons name="list-outline" size={18} color="#666" />
            </View>
            <TouchableOpacity style={styles.fieldInput} onPress={handleTypePress} testID="addintakeformscreen-touchableopacity-3-btn">
              <Text style={selectedTypeLabel ? styles.fieldValue : styles.fieldPlaceholder}>
                {selectedTypeLabel || 'SELECT TYPE'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Field Name */}
          <View style={styles.fieldContainer}>
            <TextInput
              style={styles.fieldNameInput}
              placeholder="Field name"
              placeholderTextColor="#999"
              value={fieldName}
              onChangeText={setFieldName}
            />
          </View>

          {/* Service Selection */}
          <TouchableOpacity style={styles.serviceContainer} onPress={handleServiceSelection} testID="addintakeformscreen-touchableopacity-4-btn">
            <Text style={styles.serviceText}>{getServiceButtonText()}</Text>
          </TouchableOpacity>

          {/* Options (LIST / RADIO) */}
          {typeNeedsOptions && (
            <View style={styles.sectionContainer}>
              <Text style={styles.sectionTitle}>Options</Text>
              {options.map((option, index) => (
                <View key={index} style={styles.itemRow}>
                  <TextInput
                    style={styles.itemOptionInput}
                    placeholder={`Option ${index + 1}`}
                    placeholderTextColor="#999"
                    value={option}
                    onChangeText={(value) => handleOptionChange(index, value)}
                  />
                  {index === 0 ? (
                    <TouchableOpacity style={styles.iconButton} onPress={handleAddOption} testID={`addintakeformscreen-touchableopacity-5-btn-${String(option?.id ?? option?.Id ?? option?.key ?? option?.orderId ?? option?.OrderId ?? option?.name ?? option?.label ?? option?.value ?? index ?? 'item')}`}>
                      <Ionicons name="add" size={24} color="#03A9F4" />
                    </TouchableOpacity>
                  ) : index > 1 ? (
                    <TouchableOpacity style={styles.iconButton} onPress={() => handleRemoveOption(index)} testID={`addintakeformscreen-touchableopacity-6-btn-${String(option?.id ?? option?.Id ?? option?.key ?? option?.orderId ?? option?.OrderId ?? option?.name ?? option?.label ?? option?.value ?? index ?? 'item')}`}>
                      <Ionicons name="remove" size={24} color="#F44336" />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.iconButton} />
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Make Fields Required Toggle */}
          <View style={styles.requiredContainer}>
            <Text style={styles.requiredText}>Make Fields Required</Text>
            <Switch
              value={isRequired}
              onValueChange={setIsRequired}
              trackColor={{ false: '#D1D1D6', true: '#03A9F4' }}
              thumbColor="#fff"
            />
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
             testID="addintakeformscreen-touchableopacity-7-btn">
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Select Type</Text>
                  <TouchableOpacity onPress={() => setShowTypeModal(false)} testID="addintakeformscreen-touchableopacity-8-btn">
                    <Ionicons name="close" size={24} color="#333" />
                  </TouchableOpacity>
                </View>
                {INTAKE_FORM_TYPES.map((type, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.modalOption}
                    onPress={() => handleTypeSelect(type)}
                   testID={`addintakeformscreen-touchableopacity-9-btn-${String(type?.id ?? type?.Id ?? type?.key ?? type?.orderId ?? type?.OrderId ?? type?.name ?? type?.label ?? type?.value ?? index ?? 'item')}`}>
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
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  itemOptionInput: {
    flex: 1,
    backgroundColor: '#F0F0F0',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: '#333',
    marginRight: 8,
    minWidth: 120,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requiredContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  requiredLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  requiredIcon: {
    marginRight: 8,
  },
  requiredText: {
    fontSize: 15,
    color: '#fff',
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

export default AddIntakeFormScreen;
