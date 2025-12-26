import React, { useRef, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button, ProgressBar, Text, ActivityIndicator, TextInput, HelperText } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useStore } from '../store/useStore';
import { getPhoneChangeScript, getFillActiveElementScript } from '../constants/scripts';
import { Colors } from '../constants/colors';
import { supabase } from '../api/supabase'; // Import Supabase
import ViewShot, { captureRef } from 'react-native-view-shot';

type PhoneRouteProp = RouteProp<RootStackParamList, 'PhoneWebView'>;

const PhoneWebView = () => {
    const navigation = useNavigation<any>();
    const route = useRoute<PhoneRouteProp>();
    const { url, mode = 'auto' } = route.params;
    const { currentAccount, theme } = useStore();

    React.useEffect(() => {
        if (!currentAccount) {
            Alert.alert('تنبيه', 'لم يتم اختيار حساب. يرجى اختيار حساب أولاً.');
            navigation.goBack();
        }
    }, [currentAccount]);

    const colors = Colors[theme];
    const [progress, setProgress] = useState(0);
    const [newPhone, setNewPhone] = useState('');
    const [isPhoneSubmitted, setIsPhoneSubmitted] = useState(false);
    const webViewRef = useRef<WebView>(null);

    const isManual = mode === 'manual-phone';
    const script = (currentAccount && isPhoneSubmitted && !isManual)
        ? getPhoneChangeScript(currentAccount.nin, currentAccount.anem_id, newPhone)
        : '';

    const handleInject = (value?: string) => {
        if (!value || !webViewRef.current) return;
        const js = getFillActiveElementScript(value);
        webViewRef.current.injectJavaScript(js);
    };

    const handleMessage = (event: any) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'log') {
                console.log('WebView Log:', data.message);
            }
        } catch (e) {
            // Ignore
        }
    };

    const handleSuccessChange = async () => {
        if (currentAccount?.supabase_user_id && newPhone) {
            try {
                // Update User Phone
                const { error } = await supabase.from('users').update({
                    phone: newPhone,
                }).eq('id', currentAccount.supabase_user_id);

                if (error) {
                    console.error('Supabase update phone error:', error);
                    Alert.alert('خطأ', 'حدث خطأ أثناء حفظ رقم الهاتف.');
                    return;
                }

                // Log Activity
                await supabase.from('activities').insert({
                    user_id: currentAccount.supabase_user_id,
                    type: 'phone_change',
                    status: 'success',
                    message: `تم تغيير رقم الهاتف بنجاح إلى ${newPhone}`
                });

                Alert.alert('تم بنجاح', 'تم تحديث رقم الهاتف في حسابك.', [
                    { text: 'حسناً', onPress: () => navigation.navigate('Dashboard') }
                ]);
            } catch (e) {
                console.error(e);
            }
        }
    };

    // Manual Done Confirmation
    const handleDone = () => {
        Alert.alert(
            'تأكيد العملية',
            'هل ظهرت رسالة "تم تغيير الهاتف بنجاح" في الموقع؟',
            [
                { text: 'لا', style: 'cancel' },
                {
                    text: 'نعم',
                    onPress: handleSuccessChange
                }
            ]
        );
    };

    if (!isPhoneSubmitted) {
        return (
            <View style={[styles.container, { padding: 20, justifyContent: 'center', backgroundColor: colors.background }]}>
                <Text variant="headlineSmall" style={{ marginBottom: 20, textAlign: 'center' }}>أدخل رقم الهاتف الجديد</Text>
                <TextInput
                    mode="outlined"
                    label="رقم الهاتف"
                    value={newPhone}
                    onChangeText={setNewPhone}
                    keyboardType="phone-pad"
                    style={{ marginBottom: 10 }}
                />
                <HelperText type="info">
                    سيتم استخدام هذا الرقم لملء النموذج {isManual ? 'عند الطلب' : 'تلقائياً'}
                </HelperText>
                <Button
                    mode="contained"
                    onPress={() => {
                        if (newPhone.startsWith('0') && newPhone.length === 10) {
                            setIsPhoneSubmitted(true);
                        } else {
                            Alert.alert('خطأ', 'رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 0');
                        }
                    }}
                    style={{ marginTop: 10 }}
                >
                    متابعة
                </Button>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <ProgressBar progress={progress} color={colors.primary} style={{ height: 3 }} />

            {/* Manual Helper Bar - Moved to Top */}
            {isManual && (
                <View style={{ padding: 10, paddingBottom: 10, backgroundColor: colors.surfaceVariant, borderBottomWidth: 1, borderBottomColor: '#ccc' }}>
                    <Text style={{ textAlign: 'center', marginBottom: 5, fontSize: 12, color: colors.onSurfaceVariant }}>
                        اضغط على الخانة ثم الزر (دون إغلاق لوحة المفاتيح)
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 5 }}>
                        <Button mode="contained-tonal" compact style={{ flex: 1 }} labelStyle={{ fontSize: 10 }} onPress={() => handleInject(currentAccount?.nin)}>
                            NIN
                        </Button>
                        <Button mode="contained-tonal" compact style={{ flex: 1 }} labelStyle={{ fontSize: 10 }} onPress={() => handleInject(currentAccount?.anem_id)}>
                            ANEM ID
                        </Button>
                        <Button mode="contained-tonal" compact style={{ flex: 1 }} labelStyle={{ fontSize: 10 }} onPress={() => handleInject(newPhone)}>
                            الهاتف
                        </Button>
                    </View>
                </View>
            )}

            <WebView
                ref={webViewRef}
                source={{ uri: url }}
                onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
                onLoadEnd={() => {
                    if (webViewRef.current && script) {
                        webViewRef.current.injectJavaScript(script);
                    }
                }}
                injectedJavaScript={script}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                style={{ flex: 1 }}
                onMessage={handleMessage}
            />

            <View style={[styles.footer, { backgroundColor: colors.card }]}>
                <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
                    <Button mode="contained" icon="check" onPress={handleDone} style={{ flex: 1 }}>
                        تم تغيير الهاتف بنجاح
                    </Button>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    footer: { padding: 16, paddingBottom: 50, elevation: 4 },
});

export default PhoneWebView;
