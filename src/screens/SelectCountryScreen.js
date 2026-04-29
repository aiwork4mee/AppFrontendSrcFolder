import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getCountries } from '../api/appointyClient';
import { setSelectedCountry } from '../store/selectionSlice';

const SelectCountryScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { countries: passedCountries, onCountrySelected } = route.params || {};
  const dispatch = useDispatch();

  const [countries, setCountries] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [filteredCountries, setFilteredCountries] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If countries are passed via route params (AddCustomerScreen), use them
    if (passedCountries && passedCountries.length > 0) {
      setCountries(passedCountries);
      setFilteredCountries(passedCountries);
    } else {
      // Otherwise fetch from API (BusinessProfileScreen)
      fetchCountries();
    }
  }, [passedCountries]);

  const fetchCountries = async () => {
    try {
      setLoading(true);
      const data = await getCountries(token, tenantId);
      setCountries(data || []);
      setFilteredCountries(data || []);
    } catch (error) {
      console.error('Error fetching countries:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (countries.length > 0) {
      const filtered = countries.filter(country =>
        (country.name || country.Name || '').toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredCountries(filtered);
    }
  }, [countries, searchText]);

  const handleCountrySelect = (country) => {
    // Support both callback and Redux patterns
    if (onCountrySelected) {
      onCountrySelected(country);
    } else {
      dispatch(setSelectedCountry(country));
    }
    navigation.goBack();
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => handleCountrySelect(item)}
     testID={`selectcountryscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
      <Text style={styles.title}>{item.name || item.Name}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search countries..."
          value={searchText}
          onChangeText={setSearchText}
        />
        <Ionicons name="search-outline" size={20} color="#999" style={styles.searchIcon} />
      </View>

      <FlatList
        data={filteredCountries}
        keyExtractor={(item) => String(item.id || item.Id)}
        renderItem={renderItem}
        style={styles.list}
      />
    </View>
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
  searchContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    position: 'relative',
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 40,
    fontSize: 16,
  },
  searchIcon: {
    position: 'absolute',
    left: 30,
    top: 28,
  },
  list: {
    flex: 1,
  },
  row: { 
    padding: 16, 
    borderBottomWidth: 1, 
    borderColor: '#eee' 
  },
  title: { 
    fontSize: 16, 
    color: '#111' 
  },
});

export default SelectCountryScreen;
