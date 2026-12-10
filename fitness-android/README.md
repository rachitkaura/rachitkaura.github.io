# Fitness OS for Android

This folder packages the existing Fitness OS web app as a native Android application using Capacitor. The Android build generates a custom Fitness OS launcher icon and branded splash screen from the SVG assets in `fitness-android/assets/`.

## Install and update

The app loads the live site (`https://rachitkaura.github.io/fitness/`), so most changes reach your phone the next time you open it, with no reinstall. It keeps working offline after the first launch.

When native features change, GitHub Actions builds a new APK and publishes it at a fixed link:

**https://github.com/rachitkaura/rachitkaura.github.io/releases/latest/download/fitness-os.apk**

Open that link on your phone and install it over the existing app; your data stays. Every build is signed with the same permanent key (stored as the `FITNESS_KEYSTORE_B64` and `FITNESS_KEYSTORE_PASSWORD` repository secrets) and gets a higher version number, which is what lets Android update in place. For one-tap updates, add the repository to the free Obtainium app.

## Data and privacy

Workout logs, check-ins, meal ticks and grocery ticks are stored locally in the app's WebView storage on that phone. They are not automatically synchronized to the website, ChatGPT, or another device. Use **Progress → Export data (JSON)** regularly and keep a backup somewhere safe. Uninstalling the app or clearing its storage can erase local records.

The app works offline because the HTML app is bundled into the APK. It does not require an account or API key.

## Release signing

The workflow creates a debug APK for personal installation. A Play Store release or a distributable signed release APK requires a private signing key and protected GitHub secrets; do not commit signing keys to this repository.

## Health Connect and reminders

- **Health Connect (read-only):** in the app, open **Coach → Phone, reminders & BP week** and turn on auto-fill. Fitness OS reads daily steps, sleep, resting heart rate and weight when the app opens. It never writes to Health Connect, and anything you typed yourself is never overwritten. Requires Android 8.0+ with the Health Connect app installed.
- **Smart reminders:** morning check-in, training days, evening fuel check and blood-pressure week readings. They are scheduled on the phone for the next 7 days and skipped once you have logged the item.
