# Family Forest — React Native Mobile App (PRD v2.0)

Expo SDK 53 + Expo Router + TypeScript strict mobile build implementing `FamilyForest_PRD_v2.0_ReactNative.md`.

## Quick Start

```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your running Family Forest API URL
npm install --legacy-peer-deps
npx expo start
```

## Verification & Native Builds

```bash
# Pure domain unit tests
npm test

# Strict TypeScript check
npm run typecheck

# Hermes production bundles (iOS & Android)
npm run export:ios
npm run export:android

# EAS cloud builds (iOS Simulator / Android APK / Production)
npx eas build --profile development --platform ios
npx eas build --profile preview --platform android
npx eas build --profile production --platform all
```
