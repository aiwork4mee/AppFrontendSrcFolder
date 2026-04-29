import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { usePostHog } from 'posthog-react-native';
import {
  createCustomer,
  getCountries,
  getStates,
  getCities,
  getTimezones,
  getCustomerById,
  updateCustomer,
} from '../api/appointyClient';
import { appendCustomers } from '../store/createAppointmentSlice';

const getId = (value) => value?.id ?? value?.Id ?? null;

const getName = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value.name || value.Name || value.description || value.Description || '';
};

const textValue = (value) => (typeof value === 'string' ? value : value ? String(value) : '');

const getCandidateId = (value) => {
  const objectId = getId(value);
  if (objectId !== null && objectId !== undefined) return objectId;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }
  return null;
};

const resolveByIdOrName = (list, candidate) => {
  if (!candidate || !Array.isArray(list) || list.length === 0) return null;

  const candidateId = getCandidateId(candidate);
  if (candidateId !== null && candidateId !== undefined) {
    const byId = list.find((item) => String(getId(item)) === String(candidateId));
    if (byId) return byId;
  }

  const candidateName = getName(candidate);
  if (!candidateName) return null;
  const nameLower = candidateName.toLowerCase();
  return list.find((item) => getName(item).toLowerCase() === nameLower) || null;
};

const getCustomerAddress = (customer) =>
  customer?.address || customer?.Address || customer?.profile?.address || customer?.Profile?.Address || {};

const getCustomerContact = (customer) =>
  customer?.contactNumber || customer?.ContactNumber || {};

const getCustomerTimezone = (customer) =>
  customer?.timezone || customer?.Timezone || customer?.profile?.timezone || customer?.Profile?.Timezone || null;

const getCustomerId = (customer) =>
  customer?.id || customer?.Id || customer?.customerId || customer?.CustomerId || null;

const getBusinessAddress = (profile) =>
  profile?.address || profile?.Address || {};

const getBusinessTimezone = (settings, profile) =>
  settings?.localization?.timezone ||
  settings?.localization?.Timezone ||
  profile?.timezone ||
  profile?.Timezone ||
  null;

const AddCustomerScreen = ({ navigation, route }) => {
  const posthog = usePostHog();
  const { token, tenantId, businessProfile } = useSelector((s) => s.auth);
  const businessSettings = useSelector((s) => s.business?.settings || null);
  const { customers } = useSelector((s) => s.createAppointment);
  const dispatch = useDispatch();

  const routeParams = route.params || {};
  const returnTo = routeParams.returnTo;
  const previousSelections = routeParams.previousSelections;
  const isEditCustomer = !!routeParams.isEditCustomer;
  const seedCustomer = routeParams.customer || null;
  const editCustomerId = routeParams.customerId || getCustomerId(seedCustomer);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [homePhone, setHomePhone] = useState('');
  const [showAdditionalPhones, setShowAdditionalPhones] = useState(false);
  const [address, setAddress] = useState('');
  const [zipcode, setZipcode] = useState('');
  const [sendEmail, setSendEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [isEmailLocked, setIsEmailLocked] = useState(false);

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedState, setSelectedState] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const [selectedTimezone, setSelectedTimezone] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: isEditCustomer ? 'Edit Customer' : 'New Customer',
    });
  }, [navigation, isEditCustomer]);

  const validateEmail = useCallback((emailValue) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(emailValue);
  }, []);

  const hydrateFormForCustomer = useCallback(async (customer, countriesData, timezonesData, defaultTimezone) => {
    if (!customer) return;

    const first = textValue(customer.firstName || customer.FirstName).trim();
    const last = textValue(customer.lastName || customer.LastName).trim();
    const username = textValue(customer.userName || customer.UserName).trim();
    const customerAddress = getCustomerAddress(customer);
    const contact = getCustomerContact(customer);
    const timezone = getCustomerTimezone(customer);

    setFirstName(first);
    setLastName(last);
    setEmail(username);
    setIsEmailLocked(validateEmail(username));

    const cell = textValue(contact?.cell || contact?.Cell).trim();
    const work = textValue(contact?.work || contact?.Work).trim();
    const home = textValue(contact?.home || contact?.Home).trim();
    setMobile(cell);
    setWorkPhone(work);
    setHomePhone(home);
    setShowAdditionalPhones(Boolean(work || home));

    setAddress(textValue(customerAddress?.address1 || customerAddress?.Address1).trim());
    setZipcode(textValue(customerAddress?.zipCode || customerAddress?.ZipCode).trim());

    let matchedCountry = resolveByIdOrName(
      countriesData,
      customerAddress?.country || customerAddress?.Country || customerAddress?.countryId || customerAddress?.CountryId
    );
    if (matchedCountry) {
      setSelectedCountry(matchedCountry);
      try {
        const statesData = await getStates(getId(matchedCountry), token, tenantId);
        setStates(statesData || []);

        let matchedState = resolveByIdOrName(
          statesData,
          customerAddress?.state || customerAddress?.State || customerAddress?.stateId || customerAddress?.StateId
        );
        if (matchedState) {
          setSelectedState(matchedState);
          try {
            const citiesData = await getCities(getId(matchedState), token, tenantId);
            setCities(citiesData || []);

            let matchedCity = resolveByIdOrName(
              citiesData,
              customerAddress?.city || customerAddress?.City || customerAddress?.cityId || customerAddress?.CityId
            );
            if (matchedCity) {
              setSelectedCity(matchedCity);
            }
          } catch (error) {
            console.error('Failed to load cities for edit customer:', error);
          }
        }
      } catch (error) {
        console.error('Failed to load states for edit customer:', error);
      }
    }

    let matchedTimezone = resolveByIdOrName(timezonesData, timezone || customer?.timezoneId || customer?.TimezoneId);
    if (!matchedTimezone) {
      const tzText = textValue(timezone?.description || timezone?.Description || timezone).toLowerCase();
      if (tzText) {
        matchedTimezone = timezonesData.find(
          (t) => textValue(t?.description || t?.Description || t?.name || t?.Name).toLowerCase() === tzText
        );
      }
    }
    setSelectedTimezone(matchedTimezone || defaultTimezone || null);
  }, [tenantId, token, validateEmail]);

  const applyDefaultSelections = useCallback(async (countriesData, timezonesData) => {
    const businessAddress = getBusinessAddress(businessProfile);

    const preferredCountry = resolveByIdOrName(
      countriesData,
      businessAddress?.country || businessAddress?.Country || businessAddress?.countryId || businessAddress?.CountryId
    );
    const selectedDefaultCountry = preferredCountry || null;

    if (selectedDefaultCountry) {
      setSelectedCountry(selectedDefaultCountry);
      try {
        const statesData = await getStates(getId(selectedDefaultCountry), token, tenantId);
        const safeStates = statesData || [];
        setStates(safeStates);

        const preferredState = resolveByIdOrName(
          safeStates,
          businessAddress?.state || businessAddress?.State || businessAddress?.stateId || businessAddress?.StateId
        );
        const selectedDefaultState = preferredState || null;

        if (selectedDefaultState) {
          setSelectedState(selectedDefaultState);
          try {
            const citiesData = await getCities(getId(selectedDefaultState), token, tenantId);
            const safeCities = citiesData || [];
            setCities(safeCities);

            const preferredCity = resolveByIdOrName(
              safeCities,
              businessAddress?.city || businessAddress?.City || businessAddress?.cityId || businessAddress?.CityId
            );
            const selectedDefaultCity = preferredCity || null;

            if (selectedDefaultCity) {
              setSelectedCity(selectedDefaultCity);
            }
          } catch (error) {
            console.error('Failed to load default cities:', error);
          }
        }
      } catch (error) {
        console.error('Failed to load default states:', error);
      }
    }

    const preferredTimezone = resolveByIdOrName(timezonesData, getBusinessTimezone(businessSettings, businessProfile));
    setSelectedTimezone(preferredTimezone || null);
  }, [businessProfile, businessSettings, tenantId, token]);

  const loadInitialData = useCallback(async () => {
    if (!token || !tenantId) return;

    try {
      setInitializing(true);

      const [countriesData, timezonesData, customerData] = await Promise.all([
        getCountries(token, tenantId),
        getTimezones(token, tenantId),
        isEditCustomer && editCustomerId
          ? getCustomerById(editCustomerId, token, tenantId)
          : Promise.resolve(seedCustomer),
      ]);

      const safeCountries = countriesData || [];
      const safeTimezones = timezonesData || [];

      setCountries(safeCountries);

      if (isEditCustomer) {
        await hydrateFormForCustomer(customerData || seedCustomer, safeCountries, safeTimezones, null);
      } else {
        await applyDefaultSelections(safeCountries, safeTimezones);
      }
    } catch (error) {
      console.error('Failed to load customer form data:', error);
      Alert.alert('Error', 'Failed to load customer data.');
    } finally {
      setInitializing(false);
    }
  }, [
    applyDefaultSelections,
    editCustomerId,
    hydrateFormForCustomer,
    isEditCustomer,
    seedCustomer,
    tenantId,
    token,
  ]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleCountrySelected = useCallback(async (country) => {
    setSelectedCountry(country);
    setSelectedState(null);
    setSelectedCity(null);
    setStates([]);
    setCities([]);
    try {
      const data = await getStates(getId(country), token, tenantId);
      setStates(data || []);
    } catch (error) {
      console.error('Failed to load states:', error);
    }
  }, [tenantId, token]);

  const handleStateSelected = useCallback(async (state) => {
    setSelectedState(state);
    setSelectedCity(null);
    setCities([]);
    try {
      const data = await getCities(getId(state), token, tenantId);
      setCities(data || []);
    } catch (error) {
      console.error('Failed to load cities:', error);
    }
  }, [tenantId, token]);

  const handleCitySelected = useCallback((city) => {
    setSelectedCity(city);
  }, []);

  const handleCountryPress = () => {
    navigation.navigate('SelectCountry', {
      countries,
      onCountrySelected: handleCountrySelected,
    });
  };

  const handleStatePress = () => {
    if (states.length === 0) {
      Alert.alert('No States', 'Please select a country first');
      return;
    }
    navigation.navigate('SelectState', {
      states,
      onStateSelected: handleStateSelected,
    });
  };

  const handleCityPress = () => {
    if (cities.length === 0) {
      Alert.alert('No Cities', 'Please select a state first');
      return;
    }
    navigation.navigate('SelectCity', {
      cities,
      onCitySelected: handleCitySelected,
    });
  };

  const handleSubmit = async () => {
    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName.trim();
    const trimmedEmail = email.trim();

    if (isEditCustomer) {
      const validFields = [trimmedFirstName, trimmedLastName, trimmedEmail].some(Boolean);
      if (!validFields) {
        Alert.alert('Validation Error', 'Enter at least Email, First Name, Last Name.');
        return;
      }
      if (!editCustomerId) {
        Alert.alert('Error', 'Customer id is missing.');
        return;
      }
    } else {
      if (!trimmedFirstName || !trimmedLastName) {
        Alert.alert('Validation Error', 'Please enter First Name and Last Name');
        return;
      }
    }

    if (trimmedEmail && !validateEmail(trimmedEmail)) {
      Alert.alert('Validation Error', 'Please enter a valid email address');
      return;
    }

    setLoading(true);

    try {
      let response;

      if (isEditCustomer) {
        const customerData = {
          FirstName: trimmedFirstName,
          LastName: trimmedLastName,
          Address: address.trim(),
          ZipCode: zipcode.trim(),
          ContactNumber: {
            Cell: mobile.trim(),
            Work: workPhone.trim(),
            Home: homePhone.trim(),
          },
        };

        if (trimmedEmail) {
          customerData.UserName = trimmedEmail;
        }
        if (selectedCity) {
          customerData.CityId = getId(selectedCity);
        }
        if (selectedTimezone) {
          customerData.TimezoneId = getId(selectedTimezone);
        }

        response = await updateCustomer(editCustomerId, customerData, token, tenantId);
      } else {
        const businessAddress = getBusinessAddress(businessProfile);
        const fallbackCity = businessAddress?.city || businessAddress?.City || businessAddress?.cityId || businessAddress?.CityId;
        const fallbackTimezone = getBusinessTimezone(businessSettings, businessProfile);
        const resolvedCityId = getCandidateId(selectedCity) ?? getCandidateId(fallbackCity);
        const resolvedTimezoneId = getCandidateId(selectedTimezone) ?? getCandidateId(fallbackTimezone);

        if (!resolvedCityId || !resolvedTimezoneId) {
          Alert.alert('Error', 'Unable to resolve default city/timezone. Please reopen New Customer and try again.');
          return;
        }

        const customerData = {
          FirstName: trimmedFirstName,
          LastName: trimmedLastName,
          UserName: trimmedEmail || null,
          Address: address.trim(),
          ZipCode: zipcode.trim(),
          ContactNumber: {
            ...(mobile.trim() ? { cell: mobile.trim() } : {}),
            ...(workPhone.trim() ? { Work: workPhone.trim() } : {}),
            ...(homePhone.trim() ? { Home: homePhone.trim() } : {}),
          },
          CityId: resolvedCityId,
          TimezoneId: resolvedTimezoneId,
          Email: sendEmail,
        };

        response = await createCustomer(customerData, token, tenantId);
      }

      if (response.isSuccess && response.result && response.result.length > 0) {
        posthog?.capture(isEditCustomer ? 'customer_updated' : 'customer_created');
        const savedCustomer = response.result[0];
        const normalizedCustomer = {
          id: savedCustomer.id ?? savedCustomer.Id ?? editCustomerId,
          firstName: savedCustomer.firstName ?? savedCustomer.FirstName ?? trimmedFirstName,
          lastName: savedCustomer.lastName ?? savedCustomer.LastName ?? trimmedLastName,
          userName: savedCustomer.userName ?? savedCustomer.UserName ?? trimmedEmail,
        };

        if (isEditCustomer) {
          if (returnTo === 'CustomerProfile') {
            navigation.popTo('CustomerProfile', {
              customerId: normalizedCustomer.id || editCustomerId,
              customer: savedCustomer,
              refreshAt: Date.now(),
            });
          } else {
            navigation.goBack();
          }
          return;
        }

        const exists = customers?.some((customer) => customer.id === normalizedCustomer.id);
        if (!exists) {
          dispatch(appendCustomers([normalizedCustomer]));
        }

        if (returnTo === 'CreateAppointment') {
          navigation.popTo('CreateAppointment', {
            selectedCustomer: normalizedCustomer,
            ...(previousSelections?.selectedService && { selectedService: previousSelections.selectedService }),
            ...(previousSelections?.selectedStaff && { selectedStaff: previousSelections.selectedStaff }),
            ...(previousSelections?.date && { date: previousSelections.date }),
            ...(previousSelections?.time && { time: previousSelections.time }),
          });
        } else if (returnTo === 'SelectCustomer') {
          navigation.popTo('AppointmentDetail', {
            orderId: routeParams?.orderId,
            newCustomer: normalizedCustomer,
            refresh: true,
          });
        } else {
          navigation.goBack();
        }
      } else {
        Alert.alert('Error', isEditCustomer ? 'Failed to update customer' : 'Failed to create customer');
      }
    } catch (error) {
      console.error(isEditCustomer ? 'Failed to update customer:' : 'Failed to create customer:', error);
      Alert.alert('Error', isEditCustomer ? 'Failed to update customer. Please try again.' : 'Failed to create customer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#03A9F4" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.nameRow}>
          <View style={styles.iconContainer}>
            <Ionicons name="person-outline" size={24} color="#999" />
          </View>
          <TextInput
            style={[styles.input, styles.nameInput]}
            placeholder="First Name"
            value={firstName}
            onChangeText={setFirstName}
            placeholderTextColor="#C7C7CD"
          />
          <TextInput
            style={[styles.input, styles.nameInput]}
            placeholder="Last Name"
            value={lastName}
            onChangeText={setLastName}
            placeholderTextColor="#C7C7CD"
          />
        </View>

        <View style={styles.row}>
          <View style={styles.iconContainer}>
            <Ionicons name="mail-outline" size={24} color="#999" />
          </View>
          <TextInput
            style={[styles.input, isEmailLocked && styles.disabledInput]}
            placeholder="username@example.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor="#C7C7CD"
            editable={!isEmailLocked}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.iconContainer}>
            <Ionicons name="phone-portrait-outline" size={24} color="#999" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Mobile"
            value={mobile}
            onChangeText={setMobile}
            keyboardType="phone-pad"
            placeholderTextColor="#C7C7CD"
          />
          <TouchableOpacity
            style={styles.phoneButton}
            onPress={() => {
              if (showAdditionalPhones) {
                setShowAdditionalPhones(false);
                setWorkPhone('');
                setHomePhone('');
              } else {
                setShowAdditionalPhones(true);
              }
            }}
           testID="addcustomerscreen-touchableopacity-1-btn">
            <Ionicons name="call-outline" size={20} color="#999" />
            <Text style={styles.plusText}>{showAdditionalPhones ? '-' : '+'}</Text>
          </TouchableOpacity>
        </View>

        {showAdditionalPhones && (
          <View style={styles.doubleRow}>
            <View style={styles.halfRow}>
              <View style={styles.iconContainer}>
                <Ionicons name="briefcase-outline" size={20} color="#999" />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Work Phone"
                value={workPhone}
                onChangeText={setWorkPhone}
                keyboardType="phone-pad"
                placeholderTextColor="#C7C7CD"
              />
            </View>
            <View style={styles.halfRow}>
              <View style={styles.iconContainer}>
                <Ionicons name="home-outline" size={20} color="#999" />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Home Phone"
                value={homePhone}
                onChangeText={setHomePhone}
                keyboardType="phone-pad"
                placeholderTextColor="#C7C7CD"
              />
            </View>
          </View>
        )}

        <View style={styles.row}>
          <View style={styles.iconContainer}>
            <Ionicons name="home-outline" size={24} color="#999" />
          </View>
          <TextInput
            style={styles.input}
            placeholder="Address"
            value={address}
            onChangeText={setAddress}
            placeholderTextColor="#C7C7CD"
          />
        </View>

        <View style={styles.doubleRow}>
          <TouchableOpacity style={styles.halfRow} onPress={handleCountryPress} testID="addcustomerscreen-touchableopacity-2-btn">
            <View style={styles.iconContainer}>
              <Ionicons name="globe-outline" size={24} color="#999" />
            </View>
            <Text style={styles.dropdownText}>
              {getName(selectedCountry) || 'Select Country'}
            </Text>
            <Ionicons name="chevron-forward-outline" size={20} color="#999" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.halfRow} onPress={handleStatePress} testID="addcustomerscreen-touchableopacity-3-btn">
            <View style={styles.iconContainer}>
              <Ionicons name="globe-outline" size={24} color="#999" />
            </View>
            <Text style={styles.dropdownText}>
              {getName(selectedState) || 'Select Region'}
            </Text>
            <Ionicons name="chevron-forward-outline" size={20} color="#999" />
          </TouchableOpacity>
        </View>

        <View style={styles.doubleRow}>
          <TouchableOpacity style={styles.halfRow} onPress={handleCityPress} testID="addcustomerscreen-touchableopacity-4-btn">
            <View style={styles.iconContainer}>
              <Ionicons name="globe-outline" size={24} color="#999" />
            </View>
            <Text style={styles.dropdownText}>
              {getName(selectedCity) || 'Select City'}
            </Text>
            <Ionicons name="chevron-forward-outline" size={20} color="#999" />
          </TouchableOpacity>
          <View style={styles.halfRow}>
            <View style={styles.iconContainer}>
              <Ionicons name="flag-outline" size={24} color="#999" />
            </View>
            <TextInput
              style={[styles.input, styles.zipcodeInput]}
              placeholder="Zipcode"
              value={zipcode}
              onChangeText={setZipcode}
              placeholderTextColor="#C7C7CD"
            />
          </View>
        </View>

        {!isEditCustomer && (
          <TouchableOpacity
            style={styles.emailToggle}
            onPress={() => setSendEmail(!sendEmail)}
           testID="addcustomerscreen-touchableopacity-5-btn">
            <View style={styles.radioButton}>
              {sendEmail && <View style={styles.radioButtonInner} />}
            </View>
            <Text style={styles.emailToggleText}>Send email to client</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.addButton, loading && styles.addButtonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
         testID="addcustomerscreen-touchableopacity-6-btn">
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.addButtonText}>{isEditCustomer ? 'Update' : 'Add'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    minHeight: 48,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    minHeight: 48,
  },
  doubleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  halfRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 48,
  },
  iconContainer: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#000',
  },
  disabledInput: {
    color: '#999',
  },
  nameInput: {
    flex: 1,
  },
  zipcodeInput: {
    flex: 1,
  },
  dropdownText: {
    flex: 1,
    fontSize: 14,
    color: '#000',
  },
  phoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
  },
  plusText: {
    fontSize: 14,
    color: '#999',
    marginLeft: -2,
  },
  emailToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C7C7CD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#03A9F4',
  },
  emailToggleText: {
    fontSize: 14,
    color: '#000',
  },
  footer: {
    padding: 16,
  },
  addButton: {
    backgroundColor: '#5AC8FA',
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AddCustomerScreen;
