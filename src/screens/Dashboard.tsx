import React, { useEffect, useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, RefreshControl, Alert } from 'react-native';
import { Text, Card, Button, ProgressBar, IconButton, Badge } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';
import { supabase } from '../api/supabase';
import { removeAccount } from '../utils/secureStorage';

type DashboardNavProp = StackNavigationProp<RootStackParamList, 'Dashboard'>;

const Dashboard = () => {
  const navigation = useNavigation<DashboardNavProp>();
  const { currentAccount, theme, toggleTheme } = useStore();
  const colors = Colors[theme];
  const [userData, setUserData] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchUserData = async () => {
    if (!currentAccount?.supabase_user_id) return;
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', currentAccount.supabase_user_id)
      .single();

    if (data) setUserData(data);
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      fetchUserData();
    }, [currentAccount])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchUserData();
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'حذف الحساب',
      'هل أنت متأكد من حذف الحساب؟ سيتم حذف جميع البيانات المسجلة على هذا الجهاز نهائياً.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف نهائي',
          style: 'destructive',
          onPress: async () => {
            if (currentAccount?.id) {
              try {
                // Delete from Supabase
                if (currentAccount.supabase_user_id) {
                  const { error } = await supabase
                    .from('users')
                    .delete()
                    .eq('id', currentAccount.supabase_user_id);

                  if (error) console.error('Supabase delete error:', error);
                }
              } catch (e) {
                console.error('Remote delete failed', e);
              }

              // Delete locally
              await removeAccount(currentAccount.id);
              navigation.reset({
                index: 0,
                routes: [{ name: 'AccountPicker' }],
              });
            }
          }
        }
      ]
    );
  };

  React.useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon={theme === 'dark' ? 'weather-sunny' : 'weather-night'} onPress={toggleTheme} />
          <IconButton icon="bell-outline" onPress={() => navigation.navigate('Activities')} />
          <IconButton icon="help-circle-outline" onPress={() => navigation.navigate('Help')} />
        </View>
      ),
      headerLeft: () => (
        <IconButton icon="account-switch" onPress={() => navigation.navigate('AccountPicker')} />
      )
    });
  }, [navigation, theme]);

  if (!userData) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center' }]}>
        <Text style={{ textAlign: 'center', color: colors.text }}>جاري التحميل...</Text>
      </View>
    );
  }

  // Calculate days remaining (mock logic if subscription_end_at is null)
  const daysRemaining = userData.subscription_end_at
    ? Math.ceil((new Date(userData.subscription_end_at).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  const progress = daysRemaining > 0 ? Math.min(daysRemaining / 180, 1) : 0; // Assuming 6 months (180 days)
  const statusColor = daysRemaining > 30 ? colors.success : daysRemaining > 0 ? colors.warning : colors.error;

  const isActive = userData.account_status === 'active';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 50 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {!isActive && (
        <Card style={[styles.card, { borderColor: colors.warning, borderWidth: 1 }]}>
          <Card.Title
            title="الحساب غير مفعل"
            titleStyle={{ color: colors.warning }}
            left={(props) => <IconButton {...props} icon="alert" iconColor={colors.warning} />}
          />
          <Card.Content>
            <Text variant="bodyMedium">
              حسابك قيد المراجعة أو بانتظار الدفع. لا يمكنك استخدام الخدمات (التجديد، تغيير الهاتف) حتى يتم تفعيل الحساب.
            </Text>
          </Card.Content>
        </Card>
      )}

      {/* Identity Card */}
      <Card style={styles.card}>
        <Card.Title
          title="معلومات الحساب"
          left={(props) => <IconButton {...props} icon="card-account-details" />}
          right={() => <Badge style={{ backgroundColor: isActive ? colors.success : colors.warning, marginRight: 16 }}>{userData.account_status}</Badge>}
        />
        <Card.Content>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', marginBottom: 8 }}>
            <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>رقم التعريف الوطني (NIN): </Text>
            <Text variant="bodyMedium">{userData.nin}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap' }}>
            <Text variant="bodyMedium" style={{ fontWeight: 'bold' }}>رقم التسجيل (ANEM ID): </Text>
            <Text variant="bodyMedium">{userData.anem_id}</Text>
          </View>
        </Card.Content>
      </Card>

      {/* Renewal Status */}
      <Card style={styles.card}>
        <Card.Title title="حالة التجديد" left={(props) => <IconButton {...props} icon="refresh" />} />
        <Card.Content>
          <Text variant="bodyMedium">آخر تجديد: {userData.last_renewal_at ? new Date(userData.last_renewal_at).toLocaleDateString('ar-DZ') : 'غير متوفر'}</Text>
          <Text variant="bodyMedium" style={{ marginTop: 8 }}>انتهاء الصلاحية: {userData.subscription_end_at ? new Date(userData.subscription_end_at).toLocaleDateString('ar-DZ') : 'غير محدد'}</Text>
          <View style={{ marginTop: 16 }}>
            <Text style={{ marginBottom: 4, textAlign: 'right' }}>الأيام المتبقية: {daysRemaining > 0 ? daysRemaining : 0}</Text>
            <ProgressBar progress={progress} color={statusColor} style={{ height: 10, borderRadius: 5 }} />
          </View>
        </Card.Content>
        <Card.Actions style={{ flexDirection: 'column', gap: 8, alignItems: 'stretch', padding: 8 }}>
          <Button
            mode="contained"
            disabled={!isActive}
            onPress={() => navigation.navigate('RenewalWebView', { url: 'https://wassitonline.anem.dz/postulation/prolongationDemande', mode: 'auto' })}
          >
            تجديد تلقائي
          </Button>
          <Button
            mode="outlined"
            disabled={!isActive}
            onPress={() => navigation.navigate('RenewalWebView', { url: 'https://wassitonline.anem.dz/postulation/prolongationDemande', mode: 'manual-renew' })}
          >
            تجديد يدوي
          </Button>
        </Card.Actions>
      </Card>

      {/* Phone Card */}
      <Card style={styles.card}>
        <Card.Title title="رقم الهاتف" left={(props) => <IconButton {...props} icon="phone" />} />
        <Card.Content>
          <Text variant="headlineSmall" style={{ textAlign: 'center', marginVertical: 10 }}>
            {userData.phone || 'لم يتم تسجيل رقم هاتف'}
          </Text>
        </Card.Content>
        <Card.Actions style={{ flexDirection: 'column', gap: 8, alignItems: 'stretch', padding: 8 }}>
          <Button
            mode="contained"
            disabled={!isActive}
            onPress={() => navigation.navigate('PhoneWebView', { url: 'https://wassitonline.anem.dz/postulation/ChangementMobile', mode: 'auto' })}
          >
            تغيير تلقائي
          </Button>
          <Button
            mode="outlined"
            disabled={!isActive}
            onPress={() => navigation.navigate('PhoneWebView', { url: 'https://wassitonline.anem.dz/postulation/ChangementMobile', mode: 'manual-phone' })}
          >
            تغيير يدوي
          </Button>
        </Card.Actions>
      </Card>

      {/* PDF/Image Card */}
      <Card style={styles.card}>
        <Card.Title title="آخر وثيقة تجديد" left={(props) => <IconButton {...props} icon="image" />} />
        <Card.Content>
          {userData.last_renewal_pdf_url ? (
            <Text variant="bodyMedium">وثيقة متوفرة بتاريخ {userData.last_renewal_at ? new Date(userData.last_renewal_at).toLocaleDateString('ar-DZ') : ''}</Text>
          ) : (
            <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>لا توجد وثيقة محفوظة</Text>
          )}
        </Card.Content>
        <Card.Actions>
          <Button
            disabled={!isActive || !userData.last_renewal_pdf_url}
            onPress={() => navigation.navigate('PdfViewer', { url: userData.last_renewal_pdf_url })}
          >
            عرض الصورة
          </Button>
        </Card.Actions>
      </Card>

      <View style={{ marginTop: 20, marginBottom: 20 }}>
        <Button
          mode="outlined"
          textColor={colors.error}
          style={{ borderColor: colors.error }}
          icon="delete"
          onPress={handleDeleteAccount}
        >
          حذف الحساب نهائياً
        </Button>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  card: {
    marginBottom: 16,
  },
});

export default Dashboard;
