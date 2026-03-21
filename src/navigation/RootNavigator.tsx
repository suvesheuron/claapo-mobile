import React, { useEffect } from 'react';
import { useAuthStore } from '../stores/authStore';
import SplashScreen from '../screens/SplashScreen';
import AuthStack from './AuthStack';
import AppNavigator from './AppNavigator';

export default function RootNavigator() {
  const isLoading = useAuthStore((s) => s.isLoading);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hydrateFromStorage = useAuthStore((s) => s.hydrateFromStorage);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  if (isLoading) {
    return <SplashScreen />;
  }

  if (!isAuthenticated) {
    return <AuthStack />;
  }

  return <AppNavigator />;
}
