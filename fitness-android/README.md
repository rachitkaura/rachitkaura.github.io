# Fitness OS for Android

This folder packages the existing Fitness OS web app as a native Android application using Capacitor. The Android build generates a custom Fitness OS launcher icon and branded splash screen from the SVG assets in `fitness-android/assets/`.

## Build an APK

The repository workflow `.github/workflows/build-fitness-apk.yml` builds a debug APK automatically when Fitness OS files change, and can also be started manually:

1. Open the repository on GitHub.
2. Select **Actions** → **Build Fitness OS APK**.
3. Select **Run workflow** and wait for the job to finish.
4. Open the completed run and download the `fitness-os-android-debug-apk` artifact.
5. Extract the ZIP and install `app-debug.apk` on your Android phone. You may need to allow installation from that download source.

The APK bundles a snapshot of `fitness/index.html` at build time. Rebuild after website changes to include them.

## Data and privacy

Workout logs, check-ins, meal ticks and grocery ticks are stored locally in the app's WebView storage on that phone. They are not automatically synchronized to the website, ChatGPT, or another device. Use **Progress → Export data (JSON)** regularly and keep a backup somewhere safe. Uninstalling the app or clearing its storage can erase local records.

The app works offline because the HTML app is bundled into the APK. It does not require an account or API key.

## Release signing

The workflow creates a debug APK for personal installation. A Play Store release or a distributable signed release APK requires a private signing key and protected GitHub secrets; do not commit signing keys to this repository.

## Health Connect and reminders

- **Health Connect (read-only):** in the app, open **Coach → Phone, reminders & BP week** and turn on auto-fill. Fitness OS reads daily steps, sleep, resting heart rate and weight when the app opens. It never writes to Health Connect, and anything you typed yourself is never overwritten. Requires Android 8.0+ with the Health Connect app installed.
- **Smart reminders:** morning check-in, training days, evening fuel check and blood-pressure week readings. They are scheduled on the phone for the next 7 days and skipped once you have logged the item.
