import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import ExpoCheckbox from 'expo-checkbox';
import { getIntakeFormForService } from '../api/appointyClient';

const toLocalDateString = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const FillIntakeFormsScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { serviceId, initialValues, allCustomData, returnToScreen = 'CreateAppointment' } = route.params || {};

  const [intakeForms, setIntakeForms] = useState([]);
  const [formValues, setFormValues] = useState(initialValues || {});
  const [loading, setLoading] = useState(true);
  const [hasFetched, setHasFetched] = useState(false);
  const [showDropdown, setShowDropdown] = useState(null);
  const [previousOptions, setPreviousOptions] = useState({});
  const [showDatePicker, setShowDatePicker] = useState(null);
  const [tempDate, setTempDate] = useState(new Date());
  const scrollViewRef = React.useRef(null);
  const fieldRefs = React.useRef({});

  useEffect(() => {
    fetchIntakeForms();
  }, [serviceId]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleNext} style={{ marginRight: 16 }} testID="fillintakeformsscreen-touchableopacity-1-btn">
          <Text style={{ color: '#03A9F4', fontSize: 16, fontWeight: '600' }}>Next</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, intakeForms, formValues]);

  useEffect(() => {
    if (allCustomData && allCustomData.length > 0) {
      const options = {};
      intakeForms.forEach(form => {
        const fieldOptions = new Set();
        allCustomData.forEach(data => {
          data.customField?.forEach(field => {
            if (field.option === form.name) {
              fieldOptions.add(field.value);
            }
          });
        });
        options[form.name] = Array.from(fieldOptions);
      });
      setPreviousOptions(options);
    }
  }, [allCustomData, intakeForms]);

  const fetchIntakeForms = async () => {
    if (!serviceId) return;

    try {
      setLoading(true);
      const response = await getIntakeFormForService(serviceId, token, tenantId);
      const forms = response?.items || [];
      setIntakeForms(forms);
      setHasFetched(true);
    } catch (error) {
      console.error('Error fetching intake forms:', error);
      setHasFetched(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasFetched && !loading && intakeForms.length === 0) {
      // No intake forms for this service, go back immediately with empty array
      navigation.popTo(returnToScreen, {
        customFields: []
      });
    }
  }, [hasFetched, loading, intakeForms.length, navigation, returnToScreen]);

  const handleValueChange = (fieldName, value) => {
    setFormValues(prev => ({ ...prev, [fieldName]: value }));
    
    if (allCustomData && allCustomData.length > 0) {
      const matchingData = allCustomData.find(data => 
        data.customField?.some(f => f.option === fieldName && f.value === value)
      );
      
      if (matchingData) {
        const newValues = { ...formValues };
        matchingData.customField.forEach(field => {
          if (intakeForms.some(f => f.name === field.option)) {
            newValues[field.option] = field.value;
          }
        });
        setFormValues(newValues);
      }
    }
  };

  const sanitizeNumericInput = (value) => {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[^0-9]/g, '');
  };

  const handleNext = () => {
    const requiredForms = intakeForms.filter(f => f.isRequired);
    const missingRequired = requiredForms.filter(f => !formValues[f.name] || formValues[f.name].trim() === '');

    if (missingRequired.length > 0) {
      alert('Please fill all required fields');
      return;
    }

    const customFields = intakeForms.map(form => ({
      option: form.name,
      value: formValues[form.name] || ''
    }));

    navigation.popTo(returnToScreen, {
      customFields: customFields
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  if (intakeForms.length === 0) {
    return null;
  }

  const renderField = (form) => {
    const hasPreviousOptions = previousOptions[form.name]?.length > 0;
    const fieldType = form.type?.toUpperCase().replace(' ', '_');

    if (fieldType === 'HEADING') {
      return <Text style={styles.heading}>{form.name}</Text>;
    }

	    if (fieldType === 'CHECK_BOX' || form.type === 'CHECK BOX') {
	      return (
	        <View style={styles.checkboxContainer}>
	          <ExpoCheckbox
	            value={formValues[form.name] === 'Yes' || formValues[form.name] === true}
	            onValueChange={(val) => handleValueChange(form.name, val ? 'Yes' : 'No')}
	            color={formValues[form.name] === 'Yes' || formValues[form.name] === true ? '#03A9F4' : undefined}
	            style={styles.checkbox}
	          />
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.dropdownIconButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-2-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (fieldType === 'DATE') {
      return (
        <View>
          <TouchableOpacity
            style={styles.input}
            onPress={() => {
              setTempDate(formValues[form.name] ? new Date(formValues[form.name]) : new Date());
              setShowDatePicker(form.name);
            }}
           testID={`fillintakeformsscreen-touchableopacity-3-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
            <Text style={formValues[form.name] ? styles.inputText : styles.placeholder}>
              {formValues[form.name] || 'Select Date'}
            </Text>
          </TouchableOpacity>
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.dropdownIconButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-4-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (fieldType === 'RADIO') {
      const options = form.options || [];
      return (
        <View style={styles.radioGroup}>
          {options.map((option, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.radioOption}
              onPress={() => handleValueChange(form.name, option)}
             testID={`fillintakeformsscreen-touchableopacity-5-btn-${String(option?.id ?? option?.Id ?? option?.key ?? option?.orderId ?? option?.OrderId ?? option?.name ?? option?.label ?? option?.value ?? idx ?? 'item')}`}>
              <View style={styles.radioCircle}>
                {formValues[form.name] === option && <View style={styles.radioSelected} />}
              </View>
              <Text style={styles.radioLabel}>{option}</Text>
            </TouchableOpacity>
          ))}
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.previousValuesButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-6-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="time-outline" size={20} color="#666" />
              <Text style={styles.previousValuesText}>Previous values</Text>
            </TouchableOpacity>
          )}
        </View>
      );
	    }

	    if (fieldType === 'LIST') {
	      return (
	        <View>
	          <TouchableOpacity
	            style={styles.input}
            onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
           testID={`fillintakeformsscreen-touchableopacity-7-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
            <Text style={formValues[form.name] ? styles.inputText : styles.placeholder}>
              {formValues[form.name] || `Select ${form.name}`}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#666" style={styles.chevronIcon} />
          </TouchableOpacity>
        </View>
      );
    }

    if (fieldType === 'NUMBER') {
      return (
        <View style={styles.inputWrapper}>
          <TextInput
            style={[styles.input, hasPreviousOptions && styles.inputWithDropdown]}
            placeholder={`Enter ${form.name}`}
            value={formValues[form.name] || ''}
            onChangeText={(text) => handleValueChange(form.name, sanitizeNumericInput(text))}
            keyboardType="numeric"
          />
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.dropdownButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-8-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (fieldType === 'TEXTAREA') {
      return (
        <View 
          style={styles.inputWrapper}
          ref={(ref) => { fieldRefs.current[form.name] = ref; }}
        >
          <TextInput
            style={[styles.textArea, hasPreviousOptions && styles.inputWithDropdown]}
            placeholder={`Enter ${form.name}`}
            value={formValues[form.name] || ''}
            onChangeText={(text) => handleValueChange(form.name, text)}
            multiline={true}
            numberOfLines={5}
            textAlignVertical="top"
            onFocus={() => {
              const fieldRef = fieldRefs.current[form.name];
              if (fieldRef) {
                fieldRef.measureLayout(
                  scrollViewRef.current,
                  (x, y) => {
                    scrollViewRef.current?.scrollTo({ 
                      y: y - 50, 
                      animated: true 
                    });
                  },
                  () => {}
                );
              }
            }}
          />
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.dropdownButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-9-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    if (fieldType === 'ADDRESS' || fieldType === 'TEXT') {
      return (
        <View style={styles.inputWrapper}>
          <TextInput
            style={[styles.input, hasPreviousOptions && styles.inputWithDropdown]}
            placeholder={`Enter ${form.name}`}
            value={formValues[form.name] || ''}
            onChangeText={(text) => handleValueChange(form.name, text)}
            multiline={false}
            numberOfLines={1}
          />
          {hasPreviousOptions && (
            <TouchableOpacity 
              style={styles.dropdownButton}
              onPress={() => setShowDropdown(showDropdown === form.name ? null : form.name)}
             testID={`fillintakeformsscreen-touchableopacity-10-btn-${String(form?.id ?? form?.Id ?? form?.key ?? form?.orderId ?? form?.OrderId ?? form?.name ?? form?.label ?? form?.value ?? 'item')}`}>
              <Ionicons name="chevron-down" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return null;
  };

  const renderDropdownOptions = (form) => {
    const fieldType = form.type?.toUpperCase().replace(' ', '_');
    let options = [];

    if (fieldType === 'RADIO' || fieldType === 'LIST') {
      options = form.options || [];
    } else if (previousOptions[form.name]?.length > 0) {
      options = previousOptions[form.name];
    }

    if (options.length === 0) return null;

    return (
      <ScrollView style={styles.dropdown} nestedScrollEnabled={true}>
        {options.map((option, optIndex) => (
          <TouchableOpacity
            key={optIndex}
            style={styles.dropdownItem}
            onPress={() => {
              handleValueChange(form.name, option);
              setShowDropdown(null);
            }}
           testID={`fillintakeformsscreen-touchableopacity-11-btn-${String(option?.id ?? option?.Id ?? option?.key ?? option?.orderId ?? option?.OrderId ?? option?.name ?? option?.label ?? option?.value ?? 'item')}`}>
            <Text style={styles.dropdownItemText}>{option}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView 
        ref={scrollViewRef}
        style={styles.scrollView} 
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {intakeForms.map((form, index) => {
          const fieldType = form.type?.toUpperCase().replace(' ', '_');
          
          if (fieldType === 'HEADING') {
            return (
              <View key={index} style={styles.headingContainer}>
                {renderField(form)}
              </View>
            );
          }

          if (fieldType === 'CHECK_BOX' || form.type === 'CHECK BOX') {
            return (
              <View key={index} style={styles.fieldContainer}>
                <View style={styles.checkboxRow}>
                  {renderField(form)}
                  <Text style={styles.checkboxLabel}>
                    {form.isRequired && <Text style={styles.required}>*</Text>}
                    {form.name}
                  </Text>
                </View>
                {showDropdown === form.name && renderDropdownOptions(form)}
              </View>
            );
          }

          return (
            <View key={index} style={styles.fieldContainer}>
              <Text style={styles.label}>
                {form.isRequired && <Text style={styles.required}>*</Text>}
                {form.name}
              </Text>
              
              {renderField(form)}
              
              {showDropdown === form.name && renderDropdownOptions(form)}
            </View>
          );
        })}
      </ScrollView>

      {showDatePicker && (
        <Modal transparent visible={true} animationType="slide">
          <View style={styles.modalContainer}>
            <View style={styles.datePickerSheet}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowDatePicker(null)} testID="fillintakeformsscreen-touchableopacity-12-btn">
                  <Text style={styles.modalButton}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Select Date</Text>
                <TouchableOpacity onPress={() => {
                  handleValueChange(showDatePicker, toLocalDateString(tempDate));
                  setShowDatePicker(null);
                }} testID="fillintakeformsscreen-touchableopacity-13-btn">
                  <Text style={styles.modalButton}>Done</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.pickerContainer}>
                <DateTimePicker
                  value={tempDate}
                  mode="date"
                  display="spinner"
                  themeVariant="light"
                  onChange={(e, d) => { if (d) setTempDate(d); }}
                  style={styles.picker}
                  textColor="#000"
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  fieldContainer: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111',
    marginBottom: 8,
  },
  required: {
    color: '#FF3B30',
    marginRight: 4,
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
    minHeight: 100,
  },
  inputText: {
    fontSize: 16,
    color: '#333',
  },
  placeholder: {
    fontSize: 16,
    color: '#999',
  },
  inputWithDropdown: {
    paddingRight: 40,
  },
  dropdownButton: {
    position: 'absolute',
    right: 8,
    top: 12,
    padding: 4,
  },
  dropdownIconButton: {
    marginLeft: 8,
  },
  chevronIcon: {
    position: 'absolute',
    right: 12,
    top: 12,
  },
  dropdown: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
    maxHeight: 200,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#333',
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111',
    marginTop: 8,
  },
  headingContainer: {
    marginTop: 16,
    marginBottom: 8,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    marginRight: 12,
  },
  checkboxLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111',
    flex: 1,
  },
  radioGroup: {
    marginTop: 8,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#03A9F4',
  },
  radioLabel: {
    fontSize: 16,
    color: '#333',
  },
  previousValuesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    padding: 8,
  },
  previousValuesText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  datePickerSheet: {
    backgroundColor: '#fff',
    width: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#666',
    width: '100%',
  },
  modalButton: {
    color: '#fff',
    fontSize: 16,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 16,
  },
  pickerContainer: {
    alignItems: 'center',
    backgroundColor: '#fff',
    width: '100%',
  },
  picker: {
    backgroundColor: '#fff',
  },
});

export default FillIntakeFormsScreen;
