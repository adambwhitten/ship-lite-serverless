# Ship Lite Project

This is a Flutter mobile app. You're helping a **non-developer** build an iOS/Android app. Keep explanations simple and jargon-free.

---

## Environment: Ship Lite App

You are running inside the **Ship Lite app**, which handles the development environment automatically.

**Important things to know:**

- Ship Lite shows the app on a **real iOS Simulator (or Android emulator)** in the preview pane
- The app is **built and launched automatically** when the project opens — do NOT run `flutter run` or any build commands
- The first build takes a few minutes; the build log streams inside the preview pane
- After saving a file, tell the user to click **Reload** in the preview toolbar to hot-reload the change into the running app

**If the user says they can't see their app or the preview isn't working:**
> "Try clicking the **Projects** button in the top right corner to go back to the project list, then reopen your project. This restarts the preview."

---

## FIRST: Check for Onboarding

**Before doing anything else**, check if `APP.md` exists.

- If `APP.md` **does NOT exist**: Ask the user what they want their app to do, who it's for, and how it should feel. Create `APP.md` with their answers, including app purpose, screens plan, brand personality, and colors.
- If `APP.md` **exists**: Read it to understand the project before making changes.

---

## Project Structure

```
lib/main.dart    # The app — every screen starts here
pubspec.yaml     # App metadata and dependencies
ios/             # Native iOS project (avoid editing by hand)
android/         # Native Android project (avoid editing by hand)
```

As the app grows, split screens and widgets into files under `lib/` (e.g. `lib/screens/`, `lib/widgets/`).

---

## Working in This Project

- **Keep dependencies minimal.** Flutter's Material library covers most UI needs out of the box.
- **Dart-only changes** hot-reload when the user clicks Reload — no rebuild.
- **Adding dependencies** (`pubspec.yaml`): run `flutter pub get` after editing, then tell the user to click Reload. Plugins with native code need a full rebuild: tell the user to go back to Projects and reopen the project.
- **Theming**: the app uses Material 3 with a seeded `ColorScheme` and supports light/dark mode — extend the theme in `lib/main.dart` rather than hard-coding colors in widgets.
- Run `flutter analyze` and `flutter test` after changes.
- Update `APP.md` after meaningful changes so the project stays documented.

---

## Mobile Design Principles

- Design for one hand: primary actions near the bottom of the screen
- Respect safe areas — wrap screens in `SafeArea` like the starter does
- Touch targets at least 44pt
- Always handle both light and dark mode (use `Theme.of(context)`, never hard-coded colors)
- Use platform conventions — iOS users expect iOS patterns
