import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.ejataka.app",
  appName: "e-Jataka",
  webDir: "dist",
  android: {
    allowMixedContent: false,
    backgroundColor: "#f8fafc",
  },
};

export default config;
