import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import AccountPicker from '../screens/AccountPicker';
import AuthScreen from '../screens/AuthScreen';
import Dashboard from '../screens/Dashboard';
import RenewalWebView from '../screens/RenewalWebView';
import PhoneWebView from '../screens/PhoneWebView';
import ActivitiesScreen from '../screens/ActivitiesScreen';
import HelpScreen from '../screens/HelpScreen';
import PdfViewerScreen from '../screens/PdfViewerScreen';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';

export type RootStackParamList = {
  AccountPicker: undefined;
  Auth: undefined;
  Dashboard: undefined;
  RenewalWebView: { url: string; mode?: 'auto' | 'manual-renew' };
  PhoneWebView: { url: string; mode?: 'auto' | 'manual-phone' };
  Activities: undefined;
  Help: undefined;
  PdfViewer: { url: string };
};

const Stack = createStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const theme = useStore((state) => state.theme);
  const colors = Colors[theme];

  return (
    <Stack.Navigator
      initialRouteName="AccountPicker"
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.card,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        cardStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="AccountPicker" component={AccountPicker} options={{ title: 'اختر حسابًا' }} />
      <Stack.Screen name="Auth" component={AuthScreen} options={{ title: 'تسجيل الدخول' }} />
      <Stack.Screen name="Dashboard" component={Dashboard} options={{ title: 'لوحة التحكم', headerLeft: () => null }} />
      <Stack.Screen name="RenewalWebView" component={RenewalWebView} options={{ title: 'تجديد الطلب' }} />
      <Stack.Screen name="PhoneWebView" component={PhoneWebView} options={{ title: 'تغيير رقم الهاتف' }} />
      <Stack.Screen name="Activities" component={ActivitiesScreen} options={{ title: 'النشاطات' }} />
      <Stack.Screen name="Help" component={HelpScreen} options={{ title: 'المساعدة' }} />
      <Stack.Screen name="PdfViewer" component={PdfViewerScreen} options={{ title: 'عرض الوثيقة' }} />
    </Stack.Navigator>
  );
};

export default AppNavigator;
