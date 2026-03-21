import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../types/navigation';
import {
  LoginScreen,
  UserTypeSelectScreen,
  IndividualRegistrationScreen,
  CompanyRegistrationScreen,
  VendorRegistrationScreen,
  OtpVerifyScreen,
  ForgotPasswordScreen,
} from '../screens/auth';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="UserTypeSelect" component={UserTypeSelectScreen} />
      <Stack.Screen name="IndividualRegistration" component={IndividualRegistrationScreen} />
      <Stack.Screen name="CompanyRegistration" component={CompanyRegistrationScreen} />
      <Stack.Screen name="VendorRegistration" component={VendorRegistrationScreen} />
      <Stack.Screen name="OtpVerify" component={OtpVerifyScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
}
