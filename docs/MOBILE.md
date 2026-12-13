# 📱 App Mobile — Capacitor (iOS + Android)

O projeto já tem Capacitor configurado. Mesmo código → web + iOS + Android.

---

## Pré-requisitos

### macOS (para iOS)
- macOS 13+
- Xcode 15+ (App Store)
- CocoaPods: `sudo gem install cocoapods`
- Conta Apple Developer ($99/ano)

### Para Android (qualquer SO)
- Android Studio
- Java JDK 17+
- Conta Google Play Developer ($25 único)

---

## Setup inicial (uma vez)

```bash
# Adiciona plataformas
npx cap add android
npx cap add ios

# Confirma config
npx cap doctor
```

Isso cria as pastas `android/` e `ios/` (já no `.gitignore` parcial).

---

## Build & Run

### Sempre que houver mudança no código web:

```bash
# Build estático otimizado para mobile
npm run build && npm run cap:sync
```

### Rodar no emulador / device

**Android:**
```bash
npm run cap:android
# Abre Android Studio → Run
```

**iOS:**
```bash
npm run cap:ios
# Abre Xcode → escolha device → ▶️
```

---

## Configuração de produção

### Antes de publicar nas lojas:

1. **Substitua ícones e splash screen**
   - `resources/icon.png` (1024×1024)
   - `resources/splash.png` (2732×2732)
   - Rode: `npx capacitor-assets generate`

2. **Atualize versão**
   - `capacitor.config.ts`: appId imutável
   - `android/app/build.gradle`: `versionCode`, `versionName`
   - `ios/App/App.xcodeproj`: Version, Build

3. **Permissões** (revisar sempre)
   - Android: `android/app/src/main/AndroidManifest.xml`
   - iOS: `ios/App/App/Info.plist`

   **Princípio: peça apenas permissões necessárias.**

4. **Push notifications**
   - Firebase: crie projeto, baixe `google-services.json` (Android) e `GoogleService-Info.plist` (iOS)
   - Configure no Capacitor (plugin `@capacitor/push-notifications`)

---

## Plugins úteis

```bash
# Já instalados via capacitor/core. Plugins adicionais:
npm i @capacitor/push-notifications
npm i @capacitor/camera
npm i @capacitor/geolocation
npm i @capacitor/share
npm i @capacitor/app
npm i @capacitor/network
npm i @capacitor/preferences

# Após instalar, sempre:
npx cap sync
```

---

## Detectando ambiente

```ts
import { Capacitor } from '@capacitor/core';

if (Capacitor.isNativePlatform()) {
  // rodando no app nativo
  const platform = Capacitor.getPlatform(); // 'ios' | 'android' | 'web'
}
```

Use para:
- Mostrar/esconder botões específicos da loja
- Configurar push notification só no nativo
- Esconder o footer no app (já tem nav nativo)

---

## Submissão nas lojas

### Google Play
1. Crie app no Play Console
2. **Build AAB**:
   ```bash
   cd android
   ./gradlew bundleRelease
   ```
   Output: `android/app/build/outputs/bundle/release/app-release.aab`
3. Upload no Play Console → Production track
4. Preencha: descrição, screenshots, política de privacidade
5. Submit para review (1–7 dias)

### App Store (iOS)
1. Crie app no App Store Connect
2. **Archive no Xcode**: Product → Archive
3. Upload via Xcode Organizer
4. Preencha: descrição, screenshots, política
5. Submit para review (1–3 dias, mas Apple às vezes pede ajustes)

**Atenção:** Apple historicamente é mais rigorosa. Apps de marketplace podem ser questionados sobre comissões in-app (regra 3.1.1).

**Solução**: posicione como classificados (sem transações nativas) → aceita normalmente.

---

## Build automático com EAS Build (alternativa)

Se não quiser instalar Xcode/Android Studio:

```bash
npm install -g eas-cli
eas login
eas build --platform android  # build na nuvem
eas build --platform ios
```

Custo: $99/mês plan Production (vale a pena para times).

---

## Atualizações OTA (Over-The-Air)

Para atualizar sem precisar submeter à loja, use **Capgo** ou **Capacitor Live Updates**:

```bash
npm install @capgo/capacitor-updater
```

Limitação: só atualiza a parte web. Mudanças nativas (plugins, configs) precisam de submit.

---

## Hardening específico do mobile

- ✅ `cleartext: false` no Capacitor config (HTTPS obrigatório)
- ✅ `limitsNavigationsToAppBoundDomains: true` no iOS
- ✅ Certificate pinning (recomendado em produção bancária)
- ✅ Detectar root/jailbreak (`@aprosvetlin/capacitor-root-detection`)
- ✅ Não armazenar tokens em `localStorage` (use `@capacitor/preferences` com encryption)

---

## Custo do "virar app"

Conforme proposta original:
- Setup inicial + ajustes: **R$ 3.000 – R$ 8.000**
- Apple Developer: **R$ 550/ano**
- Google Play: **R$ 130 único**
- Push notifications (Firebase): grátis até 100k notif/mês

Tempo estimado: **1 semana** para publicar nas duas lojas.
