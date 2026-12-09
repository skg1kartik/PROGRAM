
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import PROGRAM_HTML from '../src/programHtml';

// This is the public project URL, not a secret.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || ''; 

// The public anon/publishable key must come from your .env file.
const supabaseKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  ''; 

// Never initialize Supabase with incomplete configuration.
const supabaseConfig = supabaseUrl && supabaseKey
  ? { url: supabaseUrl, key: supabaseKey }
  : null;

const bootstrap = `
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0"></script>
<script>
  window.PROGRAM_SUPABASE_CONFIG = ${JSON.stringify(supabaseConfig)};
</script>
`;

const APP_HTML = PROGRAM_HTML.replace(
  '</head>',
  `${bootstrap}</head>`
);

export default function ProgramApp() {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <iframe
          title="PROGRAM"
          srcDoc={APP_HTML}
          style={{
            width: '100%',
            height: '100%',
            border: 0
          }}
          allow="geolocation"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        source={{
          html: APP_HTML,
          baseUrl: 'https://program.local'
        }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F7F3'
  },
  webview: {
    flex: 1,
    backgroundColor: '#F7F7F3'
  }
});
