import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getStates, getCountries } from '../api/appointyClient';
import { setSelectedState } from '../store/selectionSlice';

const SelectStateScreen = ({ navigation, route }) => {
  const { token, tenantId } = useSelector((state) => state.auth);
  const { states: passedStates, countryName, countryId, onStateSelected } = route.params || {};
  const dispatch = useDispatch();

  const [states, setStates] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [filteredStates, setFilteredStates] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If states are passed via route params (AddCustomerScreen), use them
    if (passedStates && passedStates.length > 0) {
      setStates(passedStates);
      setFilteredStates(passedStates);
    } else if (countryId || countryName) {
      // Otherwise fetch from API
      fetchStates();
    }
  }, [passedStates, countryName, countryId]);

  const fetchStates = async () => {
    try {
      setLoading(true);

      let finalCountryId = countryId;

      // If countryId is provided directly (BusinessProfileScreen), use it
      // Otherwise, need to find it from countryName
      if (!finalCountryId && countryName) {
        // This path is less common, only when countryId isn't provided
        const countries = await getCountries(token, tenantId);
        const country = countries.find(c => (c.name || c.Name) === countryName);
        if (country) {
          finalCountryId = country.id || country.Id;
        }
      }

      if (finalCountryId) {
        const data = await getStates(finalCountryId, token, tenantId);
        setStates(data || []);
        setFilteredStates(data || []);
      }
    } catch (error) {
      console.error('Error fetching states:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (states.length > 0) {
      const filtered = states.filter(state =>
        (state.name || state.Name || '').toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredStates(filtered);
    }
  }, [states, searchText]);

  const handleStateSelect = (state) => {
    // Support both callback and Redux patterns
    if (onStateSelected) {
      onStateSelected(state);
    } else {
      dispatch(setSelectedState(state));
    }
    navigation.goBack();
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => handleStateSelect(item)}
     testID={`selectstatescreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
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
          placeholder="Search states..."
          value={searchText}
          onChangeText={setSearchText}
        />
        <Ionicons name="search-outline" size={20} color="#999" style={styles.searchIcon} />
      </View>

      <FlatList
        data={filteredStates}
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

export default SelectStateScreen;
