import React, { useCallback } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { Text, Card, Button, IconButton, FAB } from 'react-native-paper';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { getAccounts, removeAccount, SavedAccount } from '../utils/secureStorage';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';

type AccountPickerNavProp = StackNavigationProp<RootStackParamList, 'AccountPicker'>;

const AccountPicker = () => {
  const navigation = useNavigation<AccountPickerNavProp>();
  const [accounts, setAccounts] = React.useState<SavedAccount[]>([]);
  const { setCurrentAccount, theme } = useStore();
  const colors = Colors[theme];

  const loadAccounts = async () => {
    const data = await getAccounts();
    setAccounts(data);
  };

  useFocusEffect(
    useCallback(() => {
      loadAccounts();
    }, [])
  );

  const handleLogin = (account: SavedAccount) => {
    setCurrentAccount(account);
    navigation.reset({
      index: 0,
      routes: [{ name: 'Dashboard' }],
    });
  };

  const handleDelete = (account: SavedAccount) => {
    Alert.alert('حذف الحساب', 'هل أنت متأكد من حذف هذا الحساب من الجهاز؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: async () => {
          await removeAccount(account.id);
          loadAccounts();
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: SavedAccount }) => (
    <Card style={styles.card} onPress={() => handleLogin(item)}>
      <Card.Content style={styles.cardContent}>
        <View style={{ flex: 1 }}>
          <Text variant="titleMedium" style={{ fontWeight: 'bold', textAlign: 'left' }}>ANEM: {item.anem_id}</Text>
          <Text variant="bodyMedium" style={{ color: colors.textSecondary, textAlign: 'left' }}>
            NIN: {item.nin.length > 8 ? item.nin.substring(0, 4) + '...' + item.nin.substring(item.nin.length - 4) : item.nin}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {accounts.length === 0 ? (
        <View style={styles.emptyState}>
          <Text variant="headlineSmall" style={{ color: colors.text, textAlign: 'center' }}>لا توجد حسابات مسجلة</Text>
          <Text variant="bodyMedium" style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 10 }}>
            قم بإضافة حسابك للبدء في إدارة تجديد طلب العمل
          </Text>
        </View>
      ) : (
        <FlatList
          data={accounts}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
        />
      )}

      <FAB
        icon="plus"
        label="إضافة حساب"
        style={styles.fab}
        onPress={() => navigation.navigate('Auth')}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  list: {
    paddingBottom: 80,
  },
  card: {
    marginBottom: 12,
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    bottom: 40,
    alignSelf: 'center',
  },
});

export default AccountPicker;
