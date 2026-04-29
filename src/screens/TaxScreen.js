import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ImageBackground,
  TextInput,
  Alert,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import {
  getTaxes,
  createTax,
  deleteTax,
} from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';

const TaxScreen = () => {
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const [taxes, setTaxes] = useState([]);
  const [filteredTaxes, setFilteredTaxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [taxName, setTaxName] = useState('');
  const [taxPercent, setTaxPercent] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const taxesData = await getTaxes(token, tenantId);
      const normalizedTaxes = (taxesData || []).map((tax) => ({
        id: tax.id ?? tax.taxId ?? tax.TaxId ?? tax.Id,
        name: tax.name ?? tax.Name,
        percent: tax.percent ?? tax.percentage ?? tax.Percentage,
        isCustom: tax.isCustom ?? tax.IsCustom,
      }));
      setTaxes(normalizedTaxes);
      setFilteredTaxes(normalizedTaxes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (text) => {
    setSearchText(text);
    if (text.trim() === '') {
      setFilteredTaxes(taxes);
    } else {
      const filtered = taxes.filter((tax) =>
        tax.name?.toLowerCase().includes(text.toLowerCase())
      );
      setFilteredTaxes(filtered);
    }
  };

  const handleAddTax = () => {
    setTaxName('');
    setTaxPercent('');
    setAddModalVisible(true);
  };

  const handleSaveTax = async () => {
    if (!taxName.trim()) {
      Alert.alert('Error', 'Please enter a tax name');
      return;
    }

    const percent = parseFloat(taxPercent);
    if (isNaN(percent) || percent < 1 || percent > 100) {
      Alert.alert('Error', 'Percentage should be between 1 and 100');
      return;
    }

    try {
      const taxData = {
        name: taxName.trim(),
        percent: percent,
        isCustom: true,
      };

      await createTax(taxData, token, tenantId);
      Alert.alert('Success', 'Tax created successfully');

      setAddModalVisible(false);
      setTaxName('');
      setTaxPercent('');
      fetchData();
    } catch (err) {
      const errorMessage =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to save tax';
      Alert.alert('Error', errorMessage);
    }
  };

  const handleDeleteTax = (tax) => {
    Alert.alert(
      'Delete Tax',
      `Are you sure you want to delete "${tax.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTax(tax.id, token, tenantId);
              fetchData();
              Alert.alert('Success', 'Tax deleted successfully');
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete tax');
            }
          },
        },
      ]
    );
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const renderTaxCard = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardLeft}>
        <View style={styles.iconContainer}>
          <Ionicons name="calculator-outline" size={24} color="#03A9F4" />
        </View>
        <View style={styles.taxInfo}>
          <Text style={styles.taxName}>{item.name}</Text>
          <Text style={styles.taxPercent}>{item.percent}%</Text>
        </View>
      </View>
      <TouchableOpacity onPress={() => handleDeleteTax(item)} testID={`taxscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <Ionicons name="trash-outline" size={22} color="#F44336" />
      </TouchableOpacity>
    </View>
  );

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

        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search taxes"
              placeholderTextColor="#999"
              value={searchText}
              onChangeText={handleSearch}
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')} testID="taxscreen-touchableopacity-2-btn">
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleAddTax}
           testID="taxscreen-touchableopacity-3-btn">
            <Ionicons name="add" size={28} color="#fff" />
          </TouchableOpacity>
        </View>

        {filteredTaxes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calculator-outline" size={64} color="#fff" />
            <Text style={styles.emptyText}>No Taxes Found</Text>
            <Text style={styles.emptySubText}>Tap + to add a new tax</Text>
          </View>
        ) : (
          <FlatList
            data={filteredTaxes}
            renderItem={renderTaxCard}
            keyExtractor={(item) => item.id?.toString() || Math.random().toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>

      {/* Add/Edit Tax Modal */}
      <Modal
        visible={addModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setAddModalVisible(false)}
	      >
	        <KeyboardAvoidingView
	          style={styles.modalRoot}
	          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
	        >
	          <TouchableOpacity
	            style={styles.modalOverlay}
	            activeOpacity={1}
	            onPress={() => {
	              if (isKeyboardVisible) {
	                Keyboard.dismiss();
	                return;
	              }
	              setAddModalVisible(false);
	            }}
	           testID="taxscreen-touchableopacity-4-btn"/>

	          <View style={styles.dialog}>
	            <View style={styles.modalHeader}>
	              <Text style={styles.modalTitle}>
	                Add New Tax
	              </Text>
	              <TouchableOpacity onPress={() => setAddModalVisible(false)} testID="taxscreen-touchableopacity-5-btn">
	                <Ionicons name="close" size={28} color="#333" />
	              </TouchableOpacity>
	            </View>

	            <TextInput
	              style={styles.input}
	              placeholder="Tax name (e.g., VAT, GST)"
	              placeholderTextColor="#999"
	              value={taxName}
	              onChangeText={setTaxName}
	              maxLength={30}
	              returnKeyType="next"
	            />

	            <TextInput
	              style={styles.input}
	              placeholder="Percentage (1-100)"
	              placeholderTextColor="#999"
	              value={taxPercent}
	              onChangeText={setTaxPercent}
	              keyboardType="decimal-pad"
	              maxLength={5}
	              returnKeyType="done"
	            />

	            <TouchableOpacity style={styles.submitButton} onPress={handleSaveTax} testID="taxscreen-touchableopacity-6-btn">
	              <Text style={styles.submitButtonText}>
	                Add Tax
	              </Text>
	            </TouchableOpacity>
	          </View>
	        </KeyboardAvoidingView>
	      </Modal>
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
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginRight: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#66CC33',
    alignItems: 'center',
    justifyContent: 'center',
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
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E3F2FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  taxInfo: {
    flex: 1,
  },
  taxName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  taxPercent: {
    fontSize: 14,
    color: '#666',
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
    fontWeight: '600',
  },
  emptySubText: {
    fontSize: 14,
    color: '#fff',
    marginTop: 8,
    opacity: 0.8,
  },
	  modalRoot: {
	    flex: 1,
	    justifyContent: 'center',
	    alignItems: 'center',
	    paddingHorizontal: 20,
	  },
	  modalOverlay: {
	    ...StyleSheet.absoluteFillObject,
	    backgroundColor: 'rgba(0, 0, 0, 0.5)',
	  },
	  dialog: {
	    backgroundColor: '#fff',
	    borderRadius: 16,
	    padding: 18,
	    width: '100%',
	    maxWidth: 520,
	  },
	  modalHeader: {
	    flexDirection: 'row',
	    justifyContent: 'space-between',
	    alignItems: 'center',
	    marginBottom: 20,
	  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#333',
    marginBottom: 12,
  },
  submitButton: {
    backgroundColor: '#66CC33',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default TaxScreen;
