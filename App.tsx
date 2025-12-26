import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as PaperProvider, MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import { I18nManager } from 'react-native';
import AppNavigator from './src/navigation/AppNavigator';
import { useStore } from './src/store/useStore';

// Enforce RTL for Arabic
try {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
} catch (e) {
  console.log(e);
}

const AppContent = () => {
  const theme = useStore((state) => state.theme);
  const paperTheme = theme === 'dark' ? MD3DarkTheme : MD3LightTheme;

  return (
    <PaperProvider theme={paperTheme}>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </PaperProvider>
  );
};

export default function App() {
  return <AppContent />;
}
