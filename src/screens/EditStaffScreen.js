import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';
import { loadBackgroundImage } from '../store/backgroundSlice';
import { updateStaff } from '../api/appointyClient';

const EditStaffScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const { token, tenantId } = useSelector((state) => state.auth);
  const { customBackgroundUri } = useSelector((state) => state.background);

  const { staffProfile } = route.params;

  const [name, setName] = useState(staffProfile?.name || '');
  const [mobile, setMobile] = useState(staffProfile?.mobile || '');
  const [email, setEmail] = useState(staffProfile?.email || '');
  const [description, setDescription] = useState(staffProfile?.description || '');
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Name is required');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Error', 'Email is required');
      return;
    }

    setLoading(true);
    try {
      const updatedStaff = {
        ...staffProfile,
        name,
        mobile,
        email,
        description,
      };

      const response = await updateStaff(updatedStaff, token, tenantId);
      
      if (response?.isSuccess) {
        Alert.alert('Success', 'Profile updated successfully');
        navigation.goBack();
      } else {
        Alert.alert('Error', response?.message || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Update failed:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
      <View style={styles.overlay} />
      <SafeAreaView style={styles.container} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton} testID="editstaffscreen-touchableopacity-1-btn">
            <Ionicons name="chevron-back" size={28} color="#03A9F4" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Staff</Text>
          <TouchableOpacity onPress={handleSave} disabled={loading} testID="editstaffscreen-touchableopacity-2-btn">
            {loading ? (
              <ActivityIndicator size="small" color="#03A9F4" />
            ) : (
              <Text style={styles.saveText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.content}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            
            <View style={styles.inputContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="person-outline" size={20} color="#666" />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Name"
                value={name}
                onChangeText={setName}
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.inputContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="phone-portrait-outline" size={20} color="#666" />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Mobile"
                value={mobile}
                onChangeText={setMobile}
                keyboardType="phone-pad"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.inputContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="mail-outline" size={20} color="#666" />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor="#999"
              />
            </View>

            <View style={styles.descriptionContainer}>
               <View style={styles.descHeader}>
                 <Ionicons name="create-outline" size={20} color="#666" style={{marginRight: 8}} />
                 {/* Or use a hand icon if preferred, description field doesn't strictly need an icon inside based on screenshot, 
                     but the screenshot shows a hand pointing to description. Let's mimic structure. */}
               </View>
               <TextInput
                style={styles.descriptionInput}
                placeholder="Description"
                value={description}
                onChangeText={setDescription}
                multiline
                placeholderTextColor="#999"
              />
               <View style={styles.underline} />
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.9)', // Light overlay for edit screen
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'transparent',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#333',
  },
  saveText: {
    fontSize: 17,
    color: '#03A9F4', // Appointy Blue
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F0F0',
    borderRadius: 25, // Rounded pill shape
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  iconContainer: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  descriptionContainer: {
    marginTop: 20,
    flexDirection: 'row',
  },
  descHeader: {
    marginTop: 4,
    marginRight: 8,
  },
  descriptionInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  underline: {
    position: 'absolute',
    bottom: 0,
    left: 36, // Align with text start
    right: 0,
    height: 1,
    backgroundColor: '#E0E0E0',
  }
});

export default EditStaffScreen;
