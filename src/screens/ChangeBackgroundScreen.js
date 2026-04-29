import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ImageBackground, Alert } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { saveBackgroundImage, resetToDefaultBackground } from '../store/backgroundSlice';

const ChangeBackgroundScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { customBackgroundUri, isLoading } = useSelector((state) => state.background);

  const backgroundSource = customBackgroundUri
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const handleGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled) {
        await dispatch(saveBackgroundImage(result.assets[0].uri)).unwrap();
        navigation.goBack();
      }
    } catch (_error) {
      Alert.alert('Error', 'Failed to select image from gallery');
    }
  };

  const handleCapture = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera permission is required to take photos');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled) {
        await dispatch(saveBackgroundImage(result.assets[0].uri)).unwrap();
        navigation.goBack();
      }
    } catch (_error) {
      Alert.alert('Error', 'Failed to capture image');
    }
  };

  const handleSetDefault = async () => {
    try {
      await dispatch(resetToDefaultBackground()).unwrap();
      navigation.goBack();
    } catch (_error) {
      Alert.alert('Error', 'Failed to reset background');
    }
  };

  return (
    <View style={styles.container}>
      <ImageBackground source={backgroundSource} style={styles.background} resizeMode="cover">
        <View style={styles.overlay}>
          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={styles.optionButton} 
              onPress={handleGallery}
              disabled={isLoading}
             testID="changebackgroundscreen-touchableopacity-1-btn">
              <View style={styles.iconContainer}>
                <Ionicons name="images-outline" size={32} color="#fff" />
              </View>
              <Text style={styles.optionText}>Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.optionButton} 
              onPress={handleCapture}
              disabled={isLoading}
             testID="changebackgroundscreen-touchableopacity-2-btn">
              <View style={styles.iconContainer}>
                <Ionicons name="camera-outline" size={32} color="#fff" />
              </View>
              <Text style={styles.optionText}>Capture</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.optionButton} 
              onPress={handleSetDefault}
              disabled={isLoading}
             testID="changebackgroundscreen-touchableopacity-3-btn">
              <View style={styles.iconContainer}>
                <Ionicons name="refresh-outline" size={32} color="#fff" />
              </View>
              <Text style={styles.optionText}>Set Default</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  background: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  buttonContainer: {
    width: '100%',
    maxWidth: 300,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 20,
    marginBottom: 20,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  optionText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
});

export default ChangeBackgroundScreen;
