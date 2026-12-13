# Storm Talon: App Store Build

This folder turns the Storm Talon web game (in the folder above, ../) into an iPhone and iPad app with Capacitor. Everything runs offline inside the app, with real phone vibration (haptics). iPhone plays upright only; iPad plays either way round, like the web game.

The App Store build leaves out the studio developer tools (jss-dev.js becomes an empty file), the source folder, notes and build tools, and the game hides the Showcase chip and studio links when it runs inside the app.

## Easiest Way: Cloud Build (No Mac Needed)
The repo has a Codemagic workflow (codemagic.yaml, workflow storm-talon), set up the same way as Wreck Rally's:
1. In App Store Connect, create the app (see below) and copy its Apple ID number from App Information.
2. In codemagic.yaml, replace `APP_STORE_APPLE_ID: 0` with that number.
3. In Codemagic, add this repo and start the Storm Talon workflow. It installs, copies the game in, signs, builds and sends the build to TestFlight.

## Building On A Mac Instead
You need a Mac with Xcode 16 or newer, Node.js 20 or newer and an Apple Developer Program membership. In Terminal, from this folder:

```
npm install
npm run ios
```

That copies the latest game into the app, sets up the iOS project and opens it in Xcode. In Xcode, pick your team under Signing & Capabilities (bundle ID com.jakeysnakeystudios.stormtalon), plug in an iPhone or iPad and press Run to test. When it plays well: Product > Archive, then Distribute App > App Store Connect.

## App Store Connect
1. Create a new app: name Storm Talon, bundle ID com.jakeysnakeystudios.stormtalon, SKU stormtalon.
2. Paste the text from store/listing.md and upload the screenshots in store/screens.
3. Privacy: choose Data Not Collected and use the privacy policy link in the listing.
4. Pick the build from TestFlight and submit for review.

## Updating The Game Later
Change the game as usual (src/, then src/build.sh), push, and run the Codemagic workflow again. It numbers each build one higher than the last.
