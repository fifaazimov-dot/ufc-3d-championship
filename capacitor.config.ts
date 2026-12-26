import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fifaazimov.ufc3d',
  appName: 'UFC 3D Championship',
  webDir: 'dist',
  backgroundColor: '#06080e',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#06080e',
    allowMixedContent: false,
  },
};

export default config;
