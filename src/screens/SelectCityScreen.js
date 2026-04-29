import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getCities, getStates, getCountries } from '../api/appointyClient';
import { setSelectedCity } from '../store/selectionSlice';

const SelectCityScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { cities: passedCities, stateName, stateId, onCitySelected } = route.params || {};
  const dispatch = useDispatch();

  const [cities, setCities] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [filteredCities, setFilteredCities] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If cities are passed via route params (AddCustomerScreen), use them
    if (passedCities && passedCities.length > 0) {
      setCities(passedCities);
      setFilteredCities(passedCities);
    } else if (stateId || stateName) {
      // Otherwise fetch from API
      fetchCities();
    }
  }, [passedCities, stateName, stateId]);

  const fetchCities = async () => {
    try {
      setLoading(true);

      let finalStateId = stateId;

      // If stateId is provided directly (BusinessProfileScreen), use it
      // Otherwise, need to find it from stateName
      if (!finalStateId && stateName) {
        // This path is less common, only when stateId isn't provided
        const countries = await getCountries(token, tenantId);

        // Find the state by looping through countries (inefficient but necessary without stateId)
        for (const country of countries) {
          const countryId = country.id || country.Id;
          const states = await getStates(countryId, token, tenantId);
          const state = states.find(s => (s.name || s.Name) === stateName);
          if (state) {
            finalStateId = state.id || state.Id;
            break;
          }
        }
      }

      if (finalStateId) {
        const data = await getCities(finalStateId, token, tenantId);
        setCities(data || []);
        setFilteredCities(data || []);
      }
    } catch (error) {
      console.error('Error fetching cities:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cities.length > 0) {
      const filtered = cities.filter(city =>
        (city.name || city.Name || '').toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredCities(filtered);
    }
  }, [cities, searchText]);

  const handleCitySelect = (city) => {
    // Support both callback and Redux patterns
    if (onCitySelected) {
      onCitySelected(city);
    } else {
      dispatch(setSelectedCity(city));
    }
    navigation.goBack();
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => handleCitySelect(item)}
     testID={`selectcityscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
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
          placeholder="Search cities..."
          value={searchText}
          onChangeText={setSearchText}
        />
        <Ionicons name="search-outline" size={20} color="#999" style={styles.searchIcon} />
      </View>

      <FlatList
        data={filteredCities}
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

export default SelectCityScreen;
