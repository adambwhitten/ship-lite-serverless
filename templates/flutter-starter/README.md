# Flutter Starter

Build iOS and Android apps with your AI agent. Powered by [Flutter](https://flutter.dev) and Material 3.

## What is this?

A minimal Flutter app for building mobile apps with Claude Code inside Ship Lite. Open the project and Ship Lite boots a simulator, builds the app, and shows it live in the preview pane — tap, swipe, and type right in the workspace. Just describe what you want, and your agent handles the code.

## Getting Started

Open the project in Ship Lite. The first build takes a few minutes (the build log streams in the app) — after that, click **Reload** in the preview toolbar to hot-reload your changes into the running app.

**Requirements for the iOS preview:** macOS with Xcode and the [Flutter SDK](https://docs.flutter.dev/get-started/install) installed. Ship Lite's "Set up with AI" flow can walk you through this if anything's missing.

## Project Structure

```
lib/main.dart    # The app — every screen starts here
pubspec.yaml     # App metadata and dependencies
ios/             # Native iOS project
android/         # Native Android project
CLAUDE.md        # Instructions for Claude Code
```

## Useful Commands

```bash
flutter analyze      # Static analysis
flutter test         # Run tests
flutter pub get      # Install dependencies after editing pubspec.yaml
```

---

Built for use with [Claude Code](https://claude.com/claude-code)
