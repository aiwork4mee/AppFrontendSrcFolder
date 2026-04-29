import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, TextInput, ActivityIndicator } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { getProfessions } from '../api/appointyClient';
import { setSelectedProfession } from '../store/selectionSlice';

const SelectProfessionScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);
  const { onProfessionSelected } = route.params || {};

  const [professions, setProfessions] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [filteredProfessions, setFilteredProfessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfessions();
  }, []);

  const fetchProfessions = async () => {
    try {
      setLoading(true);
      const data = await getProfessions(token);
      setProfessions(data || []);
      setFilteredProfessions(data || []);
    } catch (error) {
      console.error('Error fetching professions:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (professions.length > 0) {
      const filtered = professions.filter(profession =>
        (profession.name || profession.Name || '').toLowerCase().includes(searchText.toLowerCase())
      );
      setFilteredProfessions(filtered);
    }
  }, [professions, searchText]);

  const handleProfessionSelect = (profession) => {
    if (onProfessionSelected) {
      // Old callback pattern for other screens
      onProfessionSelected(profession);
    } else {
      // New Redux pattern for BusinessProfileScreen
      dispatch(setSelectedProfession(profession));
    }
    navigation.goBack();
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => handleProfessionSelect(item)}
     testID={`selectprofessionscreen-touchableopacity-1-btn-${String(item?.id ?? item?.Id ?? item?.key ?? item?.orderId ?? item?.OrderId ?? item?.name ?? item?.label ?? item?.value ?? 'item')}`}>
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
          placeholder="Search professions..."
          value={searchText}
          onChangeText={setSearchText}
        />
        <Ionicons name="search-outline" size={20} color="#999" style={styles.searchIcon} />
      </View>

      <FlatList
        data={filteredProfessions}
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

export default SelectProfessionScreen;
