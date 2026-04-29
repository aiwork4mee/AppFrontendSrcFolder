import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  ImageBackground,
  Image,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useActionSheet } from '@expo/react-native-action-sheet';
import * as ImagePicker from 'expo-image-picker';
import { getBusinessProfile, getProfessions, updateBusinessProfile, uploadBusinessLogo } from '../api/appointyClient';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { clearPendingSelection, setPendingSelection } from '../store/selectionSlice';

const BusinessProfileScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { showActionSheetWithOptions } = useActionSheet();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);
  const { selectedCountry, selectedState, selectedCity, selectedProfession, pendingSelection } = useSelector((state) => state.selection);

  const [businessProfile, setBusinessProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [professionId, setProfessionId] = useState('');
  const [professionName, setProfessionName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessLocation, setBusinessLocation] = useState('');
  const [country, setCountry] = useState('');
  const [countryId, setCountryId] = useState('');
  const [region, setRegion] = useState('');
  const [regionId, setRegionId] = useState('');
  const [city, setCity] = useState('');
  const [cityId, setCityId] = useState('');
  const [zipcode, setZipcode] = useState('');
  const [phone, setPhone] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(loadBackgroundImage());
    fetchData();
  }, [dispatch]);

  // Handle selections from Redux when navigating back
  useFocusEffect(
    React.useCallback(() => {
      if (pendingSelection === 'businessProfile') {
        if (selectedProfession) {
          setProfessionId((selectedProfession.id || selectedProfession.Id).toString());
          setProfessionName(selectedProfession.name || selectedProfession.Name);
        }
        if (selectedCountry) {
          setCountry(selectedCountry.name || selectedCountry.Name);
          setCountryId((selectedCountry.id || selectedCountry.Id)?.toString() || '');
          // Clear region and city when country changes
          setRegion('');
          setRegionId('');
          setCity('');
          setCityId('');
        }
        if (selectedState) {
          setRegion(selectedState.name || selectedState.Name);
          setRegionId((selectedState.id || selectedState.Id)?.toString() || '');
          // Clear city when region changes
          setCity('');
          setCityId('');
        }
        if (selectedCity) {
          setCity(selectedCity.name || selectedCity.Name);
          setCityId((selectedCity.id || selectedCity.Id)?.toString() || '');
        }
        dispatch(clearPendingSelection());
      }
    }, [selectedCountry, selectedState, selectedCity, selectedProfession, pendingSelection, dispatch])
  );

  const fetchData = async () => {
    try {
      setLoading(true);
      const profileData = await getBusinessProfile(token, tenantId);
      setBusinessProfile(profileData);

      // Populate form fields
      setProfessionId(profileData.professionId?.toString() || '');
      setBusinessName(profileData.businessName || '');
      setBusinessLocation(profileData.address?.address1 || '');
      setCountry(profileData.address?.country?.name || '');
      setCountryId((profileData.address?.country?.id || profileData.address?.country?.Id)?.toString() || '');
      setRegion(profileData.address?.state?.name || '');
      setRegionId((profileData.address?.state?.id || profileData.address?.state?.Id)?.toString() || '');
      setCity(profileData.address?.city?.name || '');
      setCityId((profileData.address?.city?.id || profileData.address?.city?.Id)?.toString() || '');
      setZipcode(profileData.address?.zipCode || '');
      setPhone(profileData.businessPhone || '');
      setDescription(profileData.businessDescription || '');

      // Fetch professions to get profession name
      if (profileData.professionId) {
        const professions = await getProfessions(token);
        const profession = professions.find(p => (p.id || p.Id) === profileData.professionId);
        if (profession) {
          setProfessionName(profession.name || profession.Name);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleSave = async () => {
    try {
      // Validation
      if (!businessName.trim()) {
        Alert.alert('Error', 'Please enter business name');
        return;
      }
      if (!cityId) {
        Alert.alert('Error', 'Please select a city');
        return;
      }

      setSaving(true);

      const updateData = {
        FirstName: businessProfile?.firstName || '',
        LastName: businessProfile?.lastName || '',
        BusinessName: businessName.trim(),
        BusinessPhone: phone,
        BusinessDescription: description,
        Address: businessLocation,
        ProfessionId: parseInt(professionId) || 0,
        CityId: parseInt(cityId),
        Zip: zipcode,
        Latitude: businessProfile?.address?.latitude || '0',
        Longitude: businessProfile?.address?.longitude || '0',
      };

      await updateBusinessProfile(updateData, token, tenantId);
      Alert.alert('Success', 'Business profile updated successfully');

      // Refresh data
      await fetchData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update business profile');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (imageUri) => {
    try {
      setLoading(true);
      await uploadBusinessLogo(imageUri, token, tenantId);
      Alert.alert('Success', 'Logo uploaded successfully');
      await fetchData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || err.message || 'Failed to upload logo');
    } finally {
      setLoading(false);
    }
  };

  const pickImageFromGallery = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access photo library is required');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await handleImageUpload(result.assets[0].uri);
      }
    } catch (_err) {
      Alert.alert('Error', 'Failed to pick image from gallery');
    }
  };

  const captureImageFromCamera = async () => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();

      if (permissionResult.granted === false) {
        Alert.alert('Permission Required', 'Permission to access camera is required');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await handleImageUpload(result.assets[0].uri);
      }
    } catch (_err) {
      Alert.alert('Error', 'Failed to capture image from camera');
    }
  };

  const showImageOptions = () => {
    const options = ['Gallery', 'Capture', 'Cancel'];
    const cancelButtonIndex = 2;

    showActionSheetWithOptions(
      {
        options,
        cancelButtonIndex,
        title: 'Take Picture',
      },
      (buttonIndex) => {
        if (buttonIndex === 0) {
          pickImageFromGallery();
        } else if (buttonIndex === 1) {
          captureImageFromCamera();
        }
      }
    );
  };

  const renderFieldWithHeading = (heading, placeholder, value, onChangeText, keyboardType = 'default', editable = true) => (
    <View style={styles.fieldWrapper}>
      <Text style={styles.fieldHeading}>{heading}</Text>
      <View style={styles.fieldContainer}>
        <TextInput
          style={styles.fieldInput}
          placeholder={placeholder}
          placeholderTextColor="#999"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          editable={editable}
        />
      </View>
    </View>
  );

  const renderSelectorWithHeading = (heading, placeholder, value, onPress) => (
    <View style={styles.fieldWrapper}>
      <Text style={styles.fieldHeading}>{heading}</Text>
      <TouchableOpacity style={styles.fieldContainer} onPress={onPress} testID={`businessprofilescreen-touchableopacity-1-btn-${String(heading?.id ?? heading?.Id ?? heading?.key ?? heading?.orderId ?? heading?.OrderId ?? heading?.name ?? heading?.label ?? heading?.value ?? 'item')}`}>
        <Text style={value ? styles.fieldValue : styles.fieldPlaceholder}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color="#999" />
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

  if (!businessProfile) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>No business profile found</Text>
      </View>
    );
  }

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="businessprofilescreen-touchableopacity-2-btn">
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Business Profile</Text>
          <TouchableOpacity onPress={handleSave} style={styles.doneButton} disabled={saving} testID="businessprofilescreen-touchableopacity-3-btn">
            <Text style={styles.doneButtonText}>{saving ? 'Saving...' : 'Done'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Logo Section */}
          <View style={styles.logoSection}>
            <View style={styles.logoWrapper}>
              {businessProfile?.logoImageURL ? (
                <Image
                  source={{ uri: businessProfile.logoImageURL }}
                  style={styles.logoImage}
                />
              ) : (
                <View style={styles.logoPlaceholder}>
                  <Text style={styles.logoText}>
                    {businessProfile?.businessName?.charAt(0) || 'B'}
                  </Text>
                </View>
              )}
              <TouchableOpacity style={styles.cameraButton} onPress={showImageOptions} testID="businessprofilescreen-touchableopacity-4-btn">
                <Ionicons name="camera" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Form Fields */}
          {renderSelectorWithHeading('Select Profession', 'Select Profession', professionName, () => {
            dispatch(setPendingSelection('businessProfile'));
            navigation.navigate('SelectProfession');
          })}

          {renderFieldWithHeading('Business Name', 'Business Name', businessName, setBusinessName)}

          {renderFieldWithHeading('Business Location', 'Business Location', businessLocation, setBusinessLocation)}

          {renderSelectorWithHeading('Select Country', 'Select Country', country, () => {
            dispatch(setPendingSelection('businessProfile'));
            navigation.navigate('SelectCountry');
          })}

          {/* Region and City in two columns */}
          <View style={styles.fieldWrapper}>
            <View style={styles.twoColumnRow}>
              <View style={styles.halfWidth}>
                <Text style={styles.fieldHeading}>Select Region</Text>
                <TouchableOpacity
                  style={styles.fieldContainer}
                  onPress={() => {
                    if (!country) {
                      Alert.alert('Error', 'Please select a country first');
                      return;
                    }
                    dispatch(setPendingSelection('businessProfile'));
                    navigation.navigate('SelectState', {
                      countryName: country,
                      countryId: countryId,
                    });
                  }}
                 testID="businessprofilescreen-touchableopacity-5-btn">
                  <Text style={region ? styles.fieldValue : styles.fieldPlaceholder}>
                    {region || 'Select Region'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#999" />
                </TouchableOpacity>
              </View>

              <View style={styles.halfWidth}>
                <Text style={styles.fieldHeading}>Select City</Text>
                <TouchableOpacity
                  style={styles.fieldContainer}
                  onPress={() => {
                    if (!region) {
                      Alert.alert('Error', 'Please select a region first');
                      return;
                    }
                    dispatch(setPendingSelection('businessProfile'));
                    navigation.navigate('SelectCity', {
                      stateName: region,
                      stateId: regionId,
                    });
                  }}
                 testID="businessprofilescreen-touchableopacity-6-btn">
                  <Text style={city ? styles.fieldValue : styles.fieldPlaceholder}>
                    {city || 'Select City'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color="#999" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {renderFieldWithHeading('Zipcode', 'Zipcode', zipcode, setZipcode, 'numeric')}

          {renderFieldWithHeading('Phone', 'Phone', phone, setPhone, 'phone-pad')}

          {renderFieldWithHeading('Business Description', 'Business Description', description, setDescription)}
        </ScrollView>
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
  doneButton: {
    padding: 4,
  },
  doneButtonText: {
    fontSize: 17,
    color: '#03A9F4',
    fontWeight: '600',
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  fieldWrapper: {
    marginBottom: 16,
  },
  fieldHeading: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  logoWrapper: {
    position: 'relative',
  },
  logoImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  logoPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
  },
  cameraButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#03A9F4',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  fieldContainer: {
    backgroundColor: '#F0F0F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  fieldValue: {
    fontSize: 15,
    color: '#333',
  },
  fieldPlaceholder: {
    fontSize: 15,
    color: '#999',
  },
  twoColumnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
});

export default BusinessProfileScreen;
