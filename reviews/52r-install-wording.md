# Step 52r: install wording (plan OK'd 12-04)

## What changes
- Install screen and Help ("Keep the app on your phone") show only this phone's steps, with a "Using a different phone?" link to the other set. One shared copy of the steps for both.
- Android keeps the real Install app button whenever Chrome offers it; the written steps are the fallback.
- iPhone has no Install button (Safari doesn't allow one). Keep the small button pictures.
- iPhone warning banner (backup.js, `.ios-hint`): same advice, and never send someone with coins to a new empty icon without backing up first.
- Share the app message (app.js `shareAppLink`): both iPhone and Android steps (read on the other person's phone).
- Step 53 (tester kit) uses the same words.
- No saved-coin-data change.

Why: an iPhone Home Screen icon keeps its data separately from Safari, so coins entered first don't show in the icon.
Not tried on a real iPhone: he tries the steps on a borrowed one before testers.

## Approved words (wording may be fitted to the screen, meaning stays)

**Android** (Install app button when available; otherwise:)
1. In Chrome, tap the **three dots (⋮)** at the top right.
2. Tap **Install and create shortcut** (or **Add to Home screen**).
3. Tap **Install**.

**Says it's already installed?** You're all set.

**iPhone**
**Do this before adding coins.**
1. In Safari, tap **Share** (a square with an arrow pointing up). Don't see it? Tap **⋯** first.
2. Scroll down and tap **Add to Home Screen**.
3. If you see **Open as Web App**, make sure it's switched on.
4. Tap **Add**.

**Already added coins?** Before step 1, tap **☰ › Backup › Save to this phone**. After step 4, open the new icon, tap **I have a backup file**, then **Choose backup file**.

**Both end with:** From now on, open the app from its new icon so your coins stay safe.

## Check while building
- "I have a backup file" is on the welcome card of an empty app; confirm that path really reaches Choose backup file.
- Tests with old words: tests/install52e.js, tests/restore40.js.
- Sources: support.google.com/chrome/answer/9658361 ; support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios
