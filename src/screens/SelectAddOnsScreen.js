import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getAddOns, verifyDealCode } from '../api/appointyClient';

const SelectAddOnsScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { currencySymbol } = useSelector((state) => state.business);
  const {
    selectedAddOns: initialSelectedAddOns,
    serviceId,
    discountCode: initialDiscountCode,
    discountDeal: initialDiscountDeal,
  } = route.params || {};

  const [addOns, setAddOns] = useState([]);
  const [selectedAddOns, setSelectedAddOns] = useState(initialSelectedAddOns || []);
  const [discountCode, setDiscountCode] = useState(initialDiscountCode || '');
  const [loading, setLoading] = useState(false);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [appliedDeal, setAppliedDeal] = useState(initialDiscountDeal || null);

  useEffect(() => {
    fetchAddOns();
  }, []);

  const fetchAddOns = async () => {
    try {
      setLoading(true);
      const data = await getAddOns(token, tenantId);
      
      // Filter add-ons based on serviceId if provided
      let filteredAddOns = data || [];
      if (serviceId) {
        filteredAddOns = filteredAddOns.filter(addon => {
          const ids = addon.serviceIds || addon.ServiceIds || [];
          // 0 means global (all services), otherwise check for specific service ID
          return ids.includes(0) || ids.includes(Number(serviceId));
        });
      }
      
      setAddOns(filteredAddOns);
    } catch (error) {
      console.error('Error fetching add-ons:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleAddOn = (addOn) => {
    const addOnId = addOn.id || addOn.Id;
    const isSelected = selectedAddOns.some(a => (a.id || a.Id) === addOnId);

    if (isSelected) {
      setSelectedAddOns(selectedAddOns.filter(a => (a.id || a.Id) !== addOnId));
    } else {
      setSelectedAddOns([...selectedAddOns, addOn]);
    }
  };

  const handleDone = () => {
    navigation.popTo('CreateAppointment', {
      selectedAddOns,
      discountCode,
      discountDeal: appliedDeal,
    });
  };

  const handleApplyCoupon = async () => {
    const trimmed = (discountCode || '').trim();
    if (!trimmed) {
      Alert.alert('Error', 'Please enter a coupon code');
      return;
    }
    if (!token || !tenantId) return;

    try {
      setApplyingCoupon(true);
      const raw = await verifyDealCode(trimmed, token, tenantId);
      const deal = Array.isArray(raw) ? raw[0] : (raw?.results?.[0] ?? raw);
      if (!deal || !(deal.id || deal.Id)) {
        setAppliedDeal(null);
        Alert.alert('Invalid code', 'This coupon code is not valid');
        return;
      }
      setAppliedDeal(deal);
      setDiscountCode((deal.code || deal.Code || trimmed).toString());
      Alert.alert('Applied', 'Coupon code applied');
    } catch (e) {
      setAppliedDeal(null);
      const msg =
        e?.response?.data?.message ||
        e?.response?.data?.Message ||
        e?.message ||
        'Failed to apply coupon';
      Alert.alert('Error', msg);
    } finally {
      setApplyingCoupon(false);
    }
  };

  const renderItem = ({ item }) => {
    const addOnId = item.id || item.Id;
    const isSelected = selectedAddOns.some(a => (a.id || a.Id) === addOnId);
    
    // Calculate cost: use item.cost/Cost if available, otherwise check items array
    let cost = item.cost || item.Cost;
    if (cost === undefined || cost === null) {
      if (item.items && item.items.length > 0) {
        cost = item.items[0].cost || item.items[0].Cost;
      }
    }
    cost = cost || 0;

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => toggleAddOn(item)}
       testID={`selectaddonsscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
        <View style={styles.checkboxContainer}>
          <Ionicons
            name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={isSelected ? '#03A9F4' : '#999'}
          />
        </View>
        <View style={styles.addOnInfo}>
          <Text style={styles.title}>{item.title || item.Title}</Text>
          {item.description && (
            <Text style={styles.description}>{item.description}</Text>
          )}
        </View>
        <Text style={styles.price}>{currencySymbol}{cost}</Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {addOns.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No add-ons available</Text>
        </View>
      ) : (
        <FlatList
          data={addOns}
          keyExtractor={(item) => String(item.id || item.Id)}
          renderItem={renderItem}
          style={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <View style={styles.footer}>
        <View style={styles.couponRow}>
          <TextInput
            style={styles.couponInput}
            placeholder="Enter Coupon Code"
            placeholderTextColor="#999"
            value={discountCode}
            onChangeText={(t) => {
              setDiscountCode(t);
              setAppliedDeal(null);
            }}
            autoCapitalize="characters"
            returnKeyType="done"
            onSubmitEditing={handleApplyCoupon}
          />
          <TouchableOpacity
            style={[styles.applyButton, applyingCoupon && { opacity: 0.7 }]}
            onPress={handleApplyCoupon}
            disabled={applyingCoupon}
           testID="selectaddonsscreen-touchableopacity-2-btn">
            {applyingCoupon ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.applyButtonText}>Apply</Text>
            )}
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.doneButton} onPress={handleDone} testID="selectaddonsscreen-touchableopacity-3-btn">
          <Text style={styles.doneButtonText}>Done ({selectedAddOns.length} selected)</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff'
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#eee'
  },
  checkboxContainer: {
    marginRight: 12,
  },
  addOnInfo: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    color: '#111',
    marginBottom: 2,
  },
  description: {
    fontSize: 13,
    color: '#666',
  },
  price: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderColor: '#eee',
    backgroundColor: '#fff',
  },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  couponInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    flex: 1,
  },
  applyButton: {
    backgroundColor: '#03A9F4',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 74,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  doneButton: {
    backgroundColor: '#03A9F4',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SelectAddOnsScreen;
