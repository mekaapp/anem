import React, { useRef, useState } from 'react';
import { View, StyleSheet, Alert, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button, ProgressBar, Text, ActivityIndicator } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useStore } from '../store/useStore';
import { getRenewalScript, getFillActiveElementScript } from '../constants/scripts';
import { supabase } from '../api/supabase';
import { Colors } from '../constants/colors';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import ViewShot, { captureRef } from 'react-native-view-shot';

type RenewalRouteProp = RouteProp<RootStackParamList, 'RenewalWebView'>;

const RenewalWebView = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<RenewalRouteProp>();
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
  const [downloading, setDownloading] = useState(false);
  // const [extractedExpiry, setExtractedExpiry] = useState<string | null>(null);
  const webViewRef = useRef<WebView>(null);
  const viewShotRef = useRef<ViewShot>(null);

  const isManual = mode === 'manual-renew';
  const script = (currentAccount && !isManual) ? getRenewalScript(currentAccount.nin, currentAccount.anem_id) : '';

  const handleInject = (value?: string) => {
    if (!value || !webViewRef.current) return;
    const js = getFillActiveElementScript(value);
    webViewRef.current.injectJavaScript(js);
  };

  const [capturedProof, setCapturedProof] = useState<string | null>(null);

  const handleMessage = async (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'log') {
        console.log('WebView Log:', data.message);
      }
      if (data.type === 'pdf_base64' && data.data) {
        console.log('Received PDF Base64');
        setDownloading(true);
        try {
          const filename = 'attestation_anem.pdf';

          // Create Downloads directory if it doesn't exist
          const downloadsDir = FileSystem.documentDirectory + 'Downloads/';
          const dirInfo = await FileSystem.getInfoAsync(downloadsDir);
          if (!dirInfo.exists) {
            await FileSystem.makeDirectoryAsync(downloadsDir, { intermediates: true });
          }

          const targetUri = downloadsDir + filename;

          // data is essentially "data:application/pdf;base64,JVBER..."
          // We need to strip the prefix
          const base64Code = data.data.split('base64,')[1];

          await FileSystem.writeAsStringAsync(targetUri, base64Code, {
            encoding: FileSystem.EncodingType.Base64
          });

          setDownloading(false);
          setCapturedProof(targetUri);

        } catch (e) {
          console.error('Base64 Save Error:', e);
          setDownloading(false);
        }
      }

      if (data.type === 'pdf_found' && data.url) {
        // Fallback or ignore if script handles it via XHR
        // ... Log only
        console.log('PDF URL Detected by script (handled via base64):', data.url);
      }
      if (data.type === 'capture_proof') {
        console.log('Auto-capturing proof...');
        setDownloading(true);
        setTimeout(async () => {
          const uri = await handleScreenshot();
          setCapturedProof(uri);
          setDownloading(false);
        }, 500);
      }
    } catch (e) {
      // Ignore
    }
  };

  const handleSuccessRenewal = async (proofUri: string | null) => {
    let expiryDate = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();

    if (currentAccount?.supabase_user_id) {
      await supabase.from('users').update({
        last_renewal_at: new Date().toISOString(),
        subscription_end_at: expiryDate,
        account_status: 'active',
        last_renewal_pdf_url: proofUri || undefined
      }).eq('id', currentAccount.supabase_user_id);

      await supabase.from('activities').insert({
        user_id: currentAccount.supabase_user_id,
        type: 'renewal',
        status: 'success',
        message: `تم تجديد طلب العمل بنجاح (PDF)`
      });
    }
    navigation.navigate('Dashboard');
  };

  const handleScreenshot = async () => {
    try {
      const uri = await captureRef(viewShotRef, { format: 'jpg', quality: 0.8 });
      console.log('Screenshot saved to', uri);
      return uri;
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  const handleDone = async () => {
    // If we already have a captured proof from auto-logic, use it.
    if (capturedProof) {
      await handleSuccessRenewal(capturedProof);
      return;
    }

    // Manual confirmation flow (Direct, no alert)
    setDownloading(true);
    const proofUri = await handleScreenshot();
    await handleSuccessRenewal(proofUri);
    setDownloading(false);
  };

  const handleDownloadPdf = () => {
    if (!webViewRef.current) return;

    const downloadScript = `
      (function() {
        // Find all links
        const links = Array.from(document.querySelectorAll('a, button'));
        const downloadLink = links.find(el => {
          const text = (el.innerText || el.textContent || '').toLowerCase();
          const href = (el.href || '').toLowerCase();
          return text.includes('télécharger') || text.includes('download') || 
                 text.includes('attestation') || text.includes('imprimer') ||
                 href.includes('.pdf') || href.includes('print');
        });
        
        if (downloadLink) {
          console.log('Found download link:', downloadLink.href || downloadLink.onclick);
          downloadLink.click();
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: 'Download button clicked' }));
        } else {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'log', message: 'No download link found' }));
        }
      })();
    `;

    webViewRef.current.injectJavaScript(downloadScript);
  };

  return (
    <View style={styles.container}>
      <ProgressBar progress={progress} color={colors.primary} style={{ height: 3 }} />

      {/* Manual Helper Bar - Moved to Top */}
      {isManual && (
        <View style={{ padding: 10, paddingBottom: 10, backgroundColor: colors.surfaceVariant, borderBottomWidth: 1, borderBottomColor: '#ccc' }}>
          <Text style={{ textAlign: 'center', marginBottom: 5, fontSize: 12, color: colors.onSurfaceVariant }}>
            اضغط على الخانة ثم الزر (دون إغلاق لوحة المفاتيح)
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button mode="contained-tonal" style={{ flex: 1 }} onPress={() => handleInject(currentAccount?.nin)}>
              ملء NIN
            </Button>
            <Button mode="contained-tonal" style={{ flex: 1 }} onPress={() => handleInject(currentAccount?.anem_id)}>
              ملء ANEM ID
            </Button>
          </View>
        </View>
      )}

      {downloading && (
        <View style={{ padding: 10, backgroundColor: colors.warning, alignItems: 'center' }}>
          <Text style={{ color: 'white' }}>جاري حفظ الإثبات...</Text>
          <ActivityIndicator animating={true} color="white" size="small" />
        </View>
      )}

      <ViewShot ref={viewShotRef} style={{ flex: 1 }} options={{ format: 'jpg', quality: 0.9 }}>
        <WebView
          ref={webViewRef}
          source={{ uri: url }}
          onLoadProgress={(event) => setProgress(event.nativeEvent.progress)}
          injectedJavaScript={script}
          onLoadEnd={() => {
            try {
              if (webViewRef.current && script) {
                webViewRef.current.injectJavaScript(script);
              }
            } catch { }
          }}
          onNavigationStateChange={(navState) => {
            try {
              if (webViewRef.current && script) {
                webViewRef.current.injectJavaScript(script);
              }
            } catch { }
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowFileAccess={true}
          style={{ flex: 1 }}
          onMessage={handleMessage}
        />
      </ViewShot>

      <View style={[styles.footer, { backgroundColor: colors.card }]}>
        <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
          <Button mode="outlined" icon="download" onPress={handleDownloadPdf} style={{ flex: 1 }}>
            تحميل PDF
          </Button>
          <Button mode="contained" icon="check" onPress={handleDone} style={{ flex: 1 }}>
            تم التجديد بنجاح
          </Button>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  footer: { padding: 16, paddingBottom: 50, elevation: 4 },
  button: { paddingVertical: 6 },
});

export default RenewalWebView;
