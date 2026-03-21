# Claapo Mobile App - React Native (Expo)

## Overview
Cross-platform mobile app for the Claapo film production marketplace. Connects with the existing backend at `http://localhost:3000/v1`.

## Tech Stack
- **Framework**: Expo SDK 53 (managed workflow)
- **Navigation**: React Navigation v7 (native-stack + bottom-tabs)
- **State**: Zustand (auth/role) + TanStack Query (server state)
- **Styling**: StyleSheet with brand theme constants
- **Storage**: expo-secure-store (refresh tokens)
- **HTTP**: Custom fetch wrapper (port of web api.ts)
- **Real-time**: socket.io-client
- **Icons**: @expo/vector-icons (Ionicons)

## Brand
- Primary: `#3B5BDB`
- Primary Dark: `#364FC7`
- Accent/Light: `#EEF2FF`
- Background: `#F8F9FB`
- Text: `#111B21`

## API
- Base URL: `http://10.0.2.2:3000/v1` (Android emulator -> localhost)
- All endpoints prefixed with `/v1`
- Auth: JWT Bearer token in Authorization header
- Refresh: POST `/v1/auth/refresh` with refreshToken

## Project Structure
```
src/
  api/           - HTTP client + typed endpoint functions
  stores/        - Zustand stores (auth, role)
  hooks/         - Custom hooks
  navigation/    - Navigators (root, auth, app, tabs)
  screens/       - All screens organized by feature
  components/    - Reusable UI + feature components
  theme/         - Colors, typography, spacing constants
  utils/         - Helpers (currency, date, etc.)
  types/         - TypeScript interfaces
```

## Test Accounts
- Admin: admin@claapo.test / Test@1234
- Freelancer: freelancer0001@claapo.test / Test@1234
- Company: company0001@claapo.test / Test@1234
- Vendor: vendor0001@claapo.test / Test@1234

## Commands
- `npm run android` - Run on Android emulator
- `npm run ios` - Run on iOS simulator
- `npm start` - Start Expo dev server
