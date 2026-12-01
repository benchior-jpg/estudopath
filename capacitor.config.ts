/**
 * Configuração do Capacitor (Android/iOS). O app nativo carrega a versão web publicada em
 * NEXT_PUBLIC_APP_URL, pois as rotas de API (SQLite, unpdf, Gemini) rodam no servidor Next.js.
 * Sem tipos de @capacitor/cli para o build web não depender dos pacotes nativos.
 * Para empacotar: npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android @capacitor/ios
 */
const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://estudopath.app";

const config = {
  appId: "com.estudopath.app",
  appName: "EstudoPath",
  webDir: "public",
  server: {
    url: appUrl,
    cleartext: appUrl.startsWith("http://"),
  },
  android: { allowMixedContent: false },
  ios: { contentInset: "always" },
};

export default config;
