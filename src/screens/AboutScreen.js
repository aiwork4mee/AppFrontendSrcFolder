import React, { useEffect } from 'react';
import { View, Text, Image, ImageBackground, StyleSheet } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import Constants from 'expo-constants';
import { loadBackgroundImage } from '../store/backgroundSlice';

const AboutScreen = () => {
  const dispatch = useDispatch();
  const { customBackgroundUri } = useSelector((state) => state.background);
  const version = Constants?.expoConfig?.version || '1.0.0';
  const build = Constants?.expoConfigExtra?.buildNumber || Constants?.nativeBuildVersion || '';

  useEffect(() => {
    dispatch(loadBackgroundImage());
  }, [dispatch]);

  const backgroundSource = customBackgroundUri 
    ? { uri: customBackgroundUri }
    : require('../../assets/Photo.jpg');

  return (
    <View style={{ flex: 1 }}>
      <ImageBackground source={backgroundSource} style={styles.bg} resizeMode="cover">
        <View style={styles.center}>
          <Text style={styles.appName}>Appointy</Text>
          <Text style={styles.meta}>Version {version}</Text>
          {build ? <Text style={styles.meta}>Build {String(build)}</Text> : null}
          <Image source={require('../../assets/icon.png')} style={styles.icon} resizeMode="contain" />
          <Text style={styles.copy}>Copyright 2025 © Appointy.</Text>
          <Text style={styles.copy}>All Rights Reserved.</Text>
        </View>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  bg: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  appName: { color: '#fff', fontSize: 28, fontWeight: '700', marginBottom: 4 },
  meta: { color: '#D9D9D9', fontSize: 14, marginBottom: 2 },
  icon: { width: 96, height: 96, marginTop: 16, marginBottom: 16 },
  copy: { color: '#D9D9D9', fontSize: 14 },
});

export default AboutScreen;


