import React, { useEffect, useState } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import { Text, List, ActivityIndicator } from 'react-native-paper';
import { supabase } from '../api/supabase';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';

const ActivitiesScreen = () => {
  const { currentAccount, theme } = useStore();
  const colors = Colors[theme];
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivities = async () => {
      if (!currentAccount?.supabase_user_id) return;
      const { data } = await supabase
        .from('activities')
        .select('*')
        .eq('user_id', currentAccount.supabase_user_id)
        .order('created_at', { ascending: false });
      
      if (data) setActivities(data);
      setLoading(false);
    };

    fetchActivities();
  }, [currentAccount]);

  const getIcon = (type: string) => {
    switch (type) {
      case 'login': return 'login';
      case 'renewal': return 'refresh';
      case 'change_phone': return 'phone';
      default: return 'history';
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {loading ? (
        <ActivityIndicator animating={true} style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <List.Item
              title={item.message}
              description={new Date(item.created_at).toLocaleString('ar-DZ')}
              left={(props) => <List.Icon {...props} icon={getIcon(item.type)} />}
              titleStyle={{ color: colors.text }}
              descriptionStyle={{ color: colors.textSecondary }}
            />
          )}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', marginTop: 20, color: colors.textSecondary }}>لا توجد نشاطات</Text>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default ActivitiesScreen;
