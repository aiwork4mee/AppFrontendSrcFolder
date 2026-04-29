import React, { useEffect } from 'react';
import { View, Text, ImageBackground, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { usePostHog } from 'posthog-react-native';
import { loadBackgroundImage } from '../store/backgroundSlice';

const FeedbackScreen = () => {
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const { customBackgroundUri } = useSelector((state) => state.background);

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const backgroundSource = customBackgroundUri 
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  const sendMail = () => {
    posthog?.capture('feedback_initiated');
    const subject = encodeURIComponent('Appointy Mobile Feedback');
    const body = encodeURIComponent('Please describe the issue:');
    Linking.openURL(`mailto:support@appointy.com?subject=${subject}&body=${body}`);
  };

  return (
    <View style={{ flex: 1 }}>
      <ImageBackground source={backgroundSource} style={styles.bg} resizeMode="cover">
        <View style={styles.centerWrap}>
          <TouchableOpacity style={styles.button} onPress={sendMail} testID="feedbackscreen-touchableopacity-1-btn">
            <Text style={styles.buttonText}>Report Issue</Text>
          </TouchableOpacity>
        </View>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  bg: { flex: 1 },
  centerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  button: { backgroundColor: '#7E3FF2', paddingVertical: 18, paddingHorizontal: 40, borderRadius: 16, opacity: 0.92 },
  buttonText: { color: '#E6E1F9', fontSize: 28 },
});

export default FeedbackScreen;


