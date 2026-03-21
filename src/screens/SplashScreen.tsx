import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors } from '../theme';

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Claapo</Text>
      <Text style={styles.subtitle}>Film Production Marketplace</Text>
      <ActivityIndicator
        size="large"
        color="rgba(255,255,255,0.8)"
        style={styles.spinner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
  brand: {
    fontSize: 42,
    fontWeight: '700',
    color: Colors.surface,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 8,
    fontWeight: '400',
  },
  spinner: {
    marginTop: 48,
  },
});
