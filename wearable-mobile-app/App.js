import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { WearableProvider } from './src/context/WearableContext';
import DashboardScreen from './src/screens/DashboardScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import LoginScreen from './src/screens/LoginScreen';
import * as SplashScreen from 'expo-splash-screen';

const Stack = createStackNavigator();

SplashScreen.preventAutoHideAsync();

const RootNavigator = () => (
  <Stack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: '#0f172a' },
      headerTintColor: '#3b82f6',
      headerTitleStyle: { color: '#e2e8f0', fontWeight: 'bold' },
      cardStyle: { backgroundColor: '#0f172a' },
    }}
  >
    <Stack.Screen
      name="Login"
      component={LoginScreen}
      options={{ headerShown: false }}
    />
    <Stack.Screen
      name="Dashboard"
      component={DashboardScreen}
      options={{ headerShown: false }}
    />
    <Stack.Screen
      name="History"
      component={HistoryScreen}
      options={{ headerShown: false }}
    />
  </Stack.Navigator>
);

export default function App() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <WearableProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </WearableProvider>
  );
}
