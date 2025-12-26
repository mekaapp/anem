import React, { useState } from 'react';
import { View, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { TextInput, Button, Text, ActivityIndicator, Checkbox } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { supabase } from '../api/supabase';
import { saveAccount, SavedAccount } from '../utils/secureStorage';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';
import * as Crypto from 'expo-crypto';

type AuthScreenNavProp = StackNavigationProp<RootStackParamList, 'Auth'>;

const AuthScreen = () => {
  const navigation = useNavigation<AuthScreenNavProp>();
  const [nin, setNin] = useState('');
  const [anemId, setAnemId] = useState('');

  const [loading, setLoading] = useState(false);
  const [privacyChecked, setPrivacyChecked] = useState(false);
  const { setCurrentAccount, theme } = useStore();
  const colors = Colors[theme];

  const handleCreateAccount = async () => {
    if (!privacyChecked) {
      Alert.alert('تنبيه', 'يجب الموافقة على سياسة الخصوصية للمتابعة');
      return;
    }
    if (!nin || !anemId) {
      Alert.alert('خطأ', 'يرجى إدخال جميع البيانات');
      return;
    }

    if (nin.length !== 18) {
      Alert.alert('خطأ', 'رقم التعريف الوطني (NIN) يجب أن يتكون من 18 رقمًا');
      return;
    }

    if (anemId.length !== 12) {
      Alert.alert('خطأ', 'رقم التسجيل (ANEM ID) يجب أن يتكون من 12 رقمًا');
      return;
    }



    setLoading(true);

    try {
      // Check if exists
      const { data: existing, error: fetchError } = await supabase
        .from('users')
        .select('*')
        .eq('nin', nin)
        .eq('anem_id', anemId)
        .maybeSingle();

      if (existing) {
        Alert.alert('تنبيه', 'هذا الحساب موجود بالفعل، يرجى تسجيل الدخول');
        setLoading(false);
        return;
      }

      // Create
      const { data, error } = await supabase
        .from('users')
        .insert([{ nin, anem_id: anemId, account_status: 'pending' }])
        .select()
        .single();

      if (error) throw error;

      await finishAuth(data);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'حدث خطأ غير متوقع');
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!privacyChecked) {
      Alert.alert('تنبيه', 'يجب الموافقة على سياسة الخصوصية للمتابعة');
      return;
    }
    if (!nin || !anemId) {
      Alert.alert('خطأ', 'يرجى إدخال البيانات المطلوبة (NIN و ANEM ID)');
      return;
    }

    // Optional: Add simple format check for login too
    if (nin.length !== 18 || anemId.length !== 12) {
      // lenient
    }

    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('nin', nin)
        .eq('anem_id', anemId)
        .maybeSingle();

      if (error || !data) {
        Alert.alert('خطأ', 'الحساب غير موجود، يرجى إنشاء حساب جديد');
        setLoading(false);
        return;
      }

      await finishAuth(data);
    } catch (error: any) {
      Alert.alert('خطأ', error.message || 'حدث خطأ غير متوقع');
      setLoading(false);
    }
  };
  const finishAuth = async (user: any) => {
    const account: SavedAccount = {
      id: Crypto.randomUUID(),
      nin: user.nin,
      anem_id: user.anem_id,
      supabase_user_id: user.id,
    };

    await saveAccount(account);
    setCurrentAccount(account);
    setLoading(false);

    // Log activity
    await supabase.from('activities').insert({
      user_id: user.id,
      type: 'login',
      status: 'success',
      message: 'تم تسجيل الدخول بنجاح'
    });

    navigation.reset({
      index: 0,
      routes: [{ name: 'Dashboard' }],
    });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}>
        <Text variant="headlineMedium" style={{ marginBottom: 20, textAlign: 'center', color: colors.text }}>
          مرحبًا بك
        </Text>
        <Text variant="bodyLarge" style={{ marginBottom: 30, textAlign: 'center', color: colors.textSecondary }}>
          أدخل بيانات ANEM الخاصة بك للمتابعة
        </Text>

        <TextInput
          label="رقم التعريف الوطني (NIN)"
          value={nin}
          onChangeText={setNin}
          mode="outlined"
          style={styles.input}
          keyboardType="numeric"
          maxLength={18}
        />
        <TextInput
          label="رقم التسجيل (ANEM ID)"
          value={anemId}
          onChangeText={setAnemId}
          mode="outlined"
          style={styles.input}
          keyboardType="numeric"
          maxLength={12}
        />


        {/* --- PRIVACY SECTION START --- */}
        <View style={styles.privacyContainer}>
          <View style={{ backgroundColor: colors.card, padding: 10, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: colors.border }}>
            <Text variant="bodySmall" style={{ color: colors.textSecondary, textAlign: 'right', lineHeight: 18 }}>
              أوافق على جمع بياناتي (رقم التعريف الوطني (NIN)، رقم التسجيل (ANEM ID)) واستخدامها حصرياً لإدارة التجديد الآلي. أتعهد بأن هذه البيانات محفوظة محلياً ولن تتم مشاركتها مع أي طرف ثالث نهائياً.
            </Text>
          </View>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'flex-start' }}>
            <Checkbox
              status={privacyChecked ? 'checked' : 'unchecked'}
              onPress={() => setPrivacyChecked(!privacyChecked)}
              color={colors.primary}
            />
            <Text onPress={() => setPrivacyChecked(!privacyChecked)} style={{ flex: 1, textAlign: 'right', marginRight: 8, color: colors.text }}>
              أوافق على جمع واستخدام بياناتي الشخصية
            </Text>
          </View>
        </View>
        {/* --- PRIVACY SECTION END --- */}

        {loading ? (
          <ActivityIndicator animating={true} size="large" style={{ marginTop: 20 }} />
        ) : (
          <View style={styles.buttonContainer}>
            <Button
              mode="contained"
              onPress={handleLogin}
              style={styles.button}
              disabled={!privacyChecked}
            >
              تسجيل الدخول
            </Button>
            <Button
              mode="outlined"
              onPress={handleCreateAccount}
              style={styles.button}
              disabled={!privacyChecked}
            >
              إنشاء حساب جديد
            </Button>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  input: {
    marginBottom: 16,
    textAlign: 'right',
  },
  privacyContainer: {
    marginTop: 10,
    marginBottom: 10,
  },
  buttonContainer: {
    marginTop: 20,
    gap: 12,
    paddingBottom: 50,
  },
  button: {
    paddingVertical: 6,
  },
});

export default AuthScreen;
