import React, { useCallback, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import PROGRAM_HTML from '../src/programHtml';

// Public project URL (not a secret). Can be overridden from .env.
const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://aaxzxzfwobwwdeuogeib.supabase.co';

// The public anon/publishable key must come from your .env file.
const supabaseKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

// Never initialize Supabase with incomplete configuration.
const supabaseConfig = supabaseKey ? { url: supabaseUrl, key: supabaseKey } : null;

// Values are embedded inside a <script> tag, so escape "<" to keep "</script>" from closing it.
const js = (value: unknown) => JSON.stringify(value ?? null).replace(/</g, '\\u003c');

function buildHtml(appUrl: string | null, initialHash: string) {
  const bootstrap = `
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/dist/umd/supabase.js"></script>
<script>
  window.PROGRAM_SUPABASE_CONFIG = ${js(supabaseConfig)};
  window.PROGRAM_APP_URL = ${js(appUrl)};
  window.PROGRAM_INITIAL_HASH = ${js(initialHash)};
</script>
`;
  return PROGRAM_HTML.replace('</head>', `${bootstrap}</head>`);
}

function WebProgram() {
  // Build the document once. A new srcDoc string would reload the iframe and wipe the app state.
  const html = useMemo(() => {
    const { origin, pathname, hash } = window.location;
    // Auth tokens (password reset / magic link) are handed to the app once, then removed from the address bar.
    if (/access_token=|error_description=/.test(hash)) {
      window.history.replaceState(null, '', pathname);
    }
    return buildHtml(origin + pathname, hash);
  }, []);

  // Mirror the app's route (#/explore, #/trip/…) in the browser address bar so refresh and sharing work.
  const onLoad = useCallback((e: any) => {
    const frame = e.currentTarget as HTMLIFrameElement;
    const win = frame.contentWindow;
    if (!win) return;
    const sync = () => {
      const h = win.location.hash;
      if (h.startsWith('#/') && window.location.hash !== h) {
        window.history.replaceState(null, '', window.location.pathname + h);
      }
    };
    win.addEventListener('hashchange', sync);
    sync();
  }, []);

  return (
    <View style={styles.container}>
      <iframe
        title="PROGRAM"
        srcDoc={html}
        onLoad={onLoad}
        style={{ width: '100%', height: '100%', border: 0 }}
        allow="geolocation; clipboard-write"
      />
    </View>
  );
}

function NativeProgram() {
  const html = useMemo(() => buildHtml(process.env.EXPO_PUBLIC_APP_URL || null, ''), []);
  return (
    <View style={styles.container}>
      <WebView
        source={{ html, baseUrl: 'https://program.local' }}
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

export default function ProgramApp() {
  return Platform.OS === 'web' ? <WebProgram /> : <NativeProgram />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F7F3' },
  webview: { flex: 1, backgroundColor: '#F7F7F3' }
});
