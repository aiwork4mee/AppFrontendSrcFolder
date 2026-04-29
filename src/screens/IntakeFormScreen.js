import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ImageBackground,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { getAllIntakeForms, updateIntakeForms } from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const IntakeFormScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [intakeForms, setIntakeForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const formsData = await getAllIntakeForms(token, tenantId);
      const forms = formsData?.items || [];
      setIntakeForms(forms);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteForm = (form, index) => {
    Alert.alert(
      'Delete Intake Form',
      `Are you sure you want to delete "${form.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Remove the form from the list
              const updatedForms = intakeForms.filter((_, i) => i !== index);

              // Update via API
              const result = await updateIntakeForms(
                { items: updatedForms },
                token,
                tenantId
              );

              if (result.isSuccess) {
                setIntakeForms(updatedForms);
                Alert.alert('Success', 'Intake form deleted successfully');
              } else {
                Alert.alert('Error', result.message || 'Failed to delete intake form');
              }
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete intake form');
            }
          },
        },
      ]
    );
  };

  const handleAddForm = () => {
    navigation.navigate('AddIntakeForm', {
      editMode: false,
      allForms: intakeForms,
      onSave: handleSaveForm,
    });
  };

  const handleEditForm = (form, index) => {
    navigation.navigate('AddIntakeForm', {
      editMode: true,
      form: form,
      formIndex: index,
      allForms: intakeForms,
      onSave: handleSaveForm,
    });
  };

  const handleSaveForm = async (formData, isEdit, formIndex) => {
    try {
      let updatedForms;

      if (isEdit) {
        // Update existing form
        updatedForms = intakeForms.map((form, idx) =>
          idx === formIndex ? formData : form
        );
      } else {
        // Add new form
        updatedForms = [...intakeForms, formData];
      }

      // Update via API
      const result = await updateIntakeForms(
        { items: updatedForms },
        token,
        tenantId
      );

      if (result.isSuccess) {
        setIntakeForms(updatedForms);
        Alert.alert('Success', isEdit ? 'Intake form updated successfully' : 'Intake form created successfully');
      } else {
        Alert.alert('Error', result.message || 'Failed to save intake form');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save intake form');
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderFormCard = ({ item, index }) => {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => handleEditForm(item, index)}
        activeOpacity={0.7}
       testID={`intakeformscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
        <View style={styles.cardContent}>
          <Text style={styles.formName}>{item.name || 'Unknown'}</Text>
        </View>
        <TouchableOpacity onPress={() => handleDeleteForm(item, index)} testID={`intakeformscreen-touchableopacity-2-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? index ?? 'item')}`}>
          <Ionicons name="trash-outline" size={22} color="#F44336" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Error: {error}</Text>
      </View>
    );
  }

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.headerSpacer} />

        {intakeForms.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="clipboard-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Intake Forms Found</Text>
          </View>
        ) : (
          <FlatList
            data={intakeForms}
            renderItem={renderFormCard}
            keyExtractor={(item, index) => `${item.name}-${index}`}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}

        <TouchableOpacity style={styles.fab} onPress={handleAddForm} testID="intakeformscreen-touchableopacity-3-btn">
          <Ionicons name="add" size={32} color="#fff" />
        </TouchableOpacity>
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
  headerSpacer: {
    height: 100,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardContent: {
    flex: 1,
  },
  formName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#66CC33',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    color: '#fff',
    marginTop: 16,
  },
});

export default IntakeFormScreen;
