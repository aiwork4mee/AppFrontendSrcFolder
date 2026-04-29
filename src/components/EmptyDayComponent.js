import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';

const EmptyDayComponent = ({ onAddAppointment }) => {
  return (
    <View style={styles.container}>
      
      <TouchableOpacity style={styles.card} onPress={onAddAppointment} testID="emptydaycomponent-touchableopacity-1-btn">
        <Image 
          source={require('../../assets/icon-happyface.png')} 
          style={styles.happyIcon}
          resizeMode="contain"
        />
        
        <Text style={styles.title}>Enjoy your day</Text>
        <Text style={styles.subtitle}>{"You don't have any appointment today"}</Text>
        <Text style={styles.callToAction}>Tap here to take your first appointment</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 8,
    padding: 16,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
    marginHorizontal: 16,
    minHeight: 130,
  },
  happyIcon: {
    width: 40,
    height: 40,
    marginBottom: 8,
    tintColor: '#fff',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 6,
    lineHeight: 18,
  },
  callToAction: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 16,
  },
});

export default EmptyDayComponent;
