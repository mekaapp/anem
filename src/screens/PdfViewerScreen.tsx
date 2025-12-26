import React from 'react';
import { View, Platform, Image, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useRoute, RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Text } from 'react-native-paper';

type PdfRouteProp = RouteProp<RootStackParamList, 'PdfViewer'>;

const PdfViewerScreen = () => {
  const route = useRoute<PdfRouteProp>();
  const { url } = route.params;

  if (!url) {
      return (
          <View style={styles.center}>
              <Text>لا يوجد ملف للعرض</Text>
          </View>
      );
  }

  // Check if it's an image (screenshot)
  const isImage = url.endsWith('.jpg') || url.endsWith('.png') || url.endsWith('.jpeg') || url.startsWith('file://') && !url.endsWith('.pdf');

  if (isImage) {
      return (
          <View style={styles.container}>
              <Image source={{ uri: url }} style={styles.image} resizeMode="contain" />
          </View>
      );
  }

  // For Android, we often need a viewer for remote PDFs. 
  // Local PDFs (file://) might need a different approach or a dedicated PDF library, 
  // but WebView often handles them if allowFileAccess is on.
  const isLocal = url.startsWith('file://');
  const pdfUrl = (Platform.OS === 'android' && !isLocal && !url.includes('docs.google.com'))
    ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`
    : url;

  return (
    <View style={styles.container}>
      <WebView 
        source={{ uri: pdfUrl }} 
        style={{ flex: 1 }} 
        allowFileAccess={true} 
        allowFileAccessFromFileURLs={true}
        allowUniversalAccessFromFileURLs={true}
        originWhitelist={['*']}
      />
    </View>
  );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: 'black' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    image: { flex: 1, width: '100%', height: '100%' }
});

export default PdfViewerScreen;
