import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors, Typography, Spacing } from '../../theme';

const LoadingScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>Claapo</Text>
      <ActivityIndicator
        size="large"
        color={Colors.primary}
        style={styles.spinner}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    ...Typography.h1,
    fontSize: 32,
    color: Colors.primary,
    fontWeight: '700',
    marginBottom: Spacing.xxl,
  },
  spinner: {
    marginTop: Spacing.lg,
  },
});

export default LoadingScreen;
