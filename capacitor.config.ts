import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.atriaon.servicosfacil',
  appName: 'ServiçosFácil',
  webDir: 'out',

  server: {
    // Em DEV: aponta para o Next.js local
    // Em PROD: serve o build estático empacotado
    androidScheme: 'https',
    iosScheme: 'https',
    cleartext: false, // HTTPS obrigatório
    allowNavigation: [
      'servicosfacil.com.br',
      '*.supabase.co',
      'wa.me',
    ],
  },

  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#1a3c5e',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#1a3c5e',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },

  android: {
    allowMixedContent: false, // HTTPS only
    captureInput: true,
    webContentsDebuggingEnabled: false, // prod
  },

  ios: {
    contentInset: 'always',
    preferredContentMode: 'mobile',
    scrollEnabled: true,
    limitsNavigationsToAppBoundDomains: true, // segurança extra iOS
  },
};

export default config;
