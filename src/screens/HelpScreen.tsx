import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { useStore } from '../store/useStore';
import { Colors } from '../constants/colors';

const HelpScreen = () => {
  const { theme } = useStore();
  const colors = Colors[theme];

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
      <Card style={styles.card}>
        <Card.Title title="كيفية تجديد طلب العمل" />
        <Card.Content>
          <Text variant="bodyMedium">
            1. اضغط على زر "تجديد الطلب" في لوحة التحكم.
            {'\n'}2. سيتم فتح موقع الوكالة الرسمي.
            {'\n'}3. سيقوم التطبيق بملء رقم التعريف ورقم التسجيل تلقائيًا.
            {'\n'}4. تأكد من البيانات ثم اضغط على زر "تأكيد" في صفحة الويب.
            {'\n'}5. بعد الانتهاء، اضغط على "تمت عملية التجديد بنجاح" أسفل الشاشة ليقوم التطبيق بتحديث تاريخ التجديد.
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Title title="كيفية تغيير رقم الهاتف" />
        <Card.Content>
          <Text variant="bodyMedium">
            1. اضغط على "تغيير رقم الهاتف".
            {'\n'}2. أدخل رقم الهاتف الجديد في التطبيق.
            {'\n'}3. سيتم نقلك للموقع الرسمي وتعبئة البيانات تلقائيًا.
            {'\n'}4. أكد العملية في الموقع، ثم أكدها في التطبيق.
          </Text>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Title title="معلومات عن التطبيق" />
        <Card.Content>
          <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
            هذا التطبيق هو مساعد شخصي لتسهيل التعامل مع موقع الوكالة الوطنية للتشغيل. جميع البيانات الحساسة (NIN) محفوظة في جهازك فقط.
          </Text>
        </Card.Content>
      </Card>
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

export default HelpScreen;
