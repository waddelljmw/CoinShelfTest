# Step 56: App Store + Play Store readiness (report only, 2026-12-02)

Researched overnight by an Opus helper from Apple and Google's own pages (sources at the bottom); checked against the app's code. Nothing in the app changed. Anything marked "(not confirmed)" needs a re-check before acting.

## Verdict
- **Google Play: doable, low cost.** The website can be wrapped as a "Trusted Web Activity" (the store app opens our site full screen in Chrome). Coins most likely stay where they are now. The slow part is people, not code: **12 testers for 14 days in a row**.
- **Apple App Store: costly and risky.** $99 every year, needs a Mac or a cloud build, and Apple often rejects apps that are a website in a frame. Coins in an iPhone app are kept apart from the website's coins.
- **Recommendation:** stay a web app through testers. If you want a store listing, Google Play first; Apple only once the app has clear "app-like" features.
- **Push back (Claude):** the web address is the big "costly later" item. The Play app is tied to it, and it is still `.../CoinShelfTest/`. Settle the final name and address (step 51 name check) before any store work.

## Costs
- **Apple:** $99 a year. As an individual, your legal name shows as the seller. An organization account needs a registered business and a free D-U-N-S number.
- **Google:** $25 once. ID check and a card in your legal name; personal accounts prove they own an Android phone. New personal accounts must run a closed test: **12+ testers opted in for 14 days in a row** before going public.
- Both fees fit your rule from 12-01 (store developer fees are the one exception to $0).
- **iPhone build without a Mac:** GitHub's build machines are free for public repos (ours is public); whether that covers Mac machines is not confirmed. Apple uploads need Xcode 26 or later.

## How a web app gets into each store
- **Google (TWA):** free tools Bubblewrap or PWABuilder. Google needs a proof file (`assetlinks.json`) at the root of our web address, which on GitHub Pages means a new free repo named `waddelljmw.github.io` (not confirmed).
- **Apple:** Capacitor or PWABuilder puts the site in an in-app browser. Guideline 4.2 says an app must be more than a "repackaged website"; rejections for this are common. What helps: the phone's share sheet for Backup, camera for coin photos, native tabs, maybe Face ID lock.

## Privacy and data
- **Privacy policy link:** required by both stores, even when nothing is collected.
- **Our answers:** "Data not collected" (Apple label) and "no data collected or shared" (Google Data safety). Data that never leaves the phone doesn't count as collected.
- The policy should still mention: the live metal-price request to gold-api.com, links out (PCGS, eBay), and that Report a problem opens a public GitHub page.
- **No accounts, so no account-deletion feature needed.** Short age-rating questionnaires in each store.
- **Coins on the phone:** Android TWA shares Chrome's storage (most likely the same coins as the website). An iPhone app has its own storage: users would move coins with Backup/Restore, and iOS can wipe an app's web storage when the phone is low on space. The app already asks the phone to keep its storage, but iOS may not honour that.

## Listing needs
- **Apple:** iPhone screenshots (1179×2556 or 1206×2622), iPad ones if it runs on iPad, a support web page with contact, and the encryption question ("standard only").
- **Google:** 512×512 icon, 1024×500 feature picture, 2–8 phone screenshots, description, contact email. Apps must target Android 16 (API 36).

## Selling
- **Free is simplest.** Selling means a paid-apps agreement, bank and tax forms, and the store's cut.
- Apple: 15% with the Small Business Program. Google: US fees changed in mid-2026 (about 20% plus a billing fee; not confirmed, re-check before pricing).
- Unlocking features inside the app must use the store's own in-app purchase. Decide free vs paid before the first release (Google may not let a free app become paid; not confirmed).

## Likely review problems
- **Apple 4.2 "website in a frame":** the biggest risk.
- **Trademarks:** the app shows "Red Book" (as the price-list name) and names PCGS, NGC and eBay on links. Keep them out of the app name, icon and listing.
- **gold-api.com:** we need its terms to allow use in a store app (terms not found).
- **Contact:** Report a problem needs a GitHub account; add an email or contact page.

## What our app would need
- [S] Privacy policy page, linked in the app
- [S] Support/contact page with an email
- [S] Store icon, feature picture, screenshots
- [S] Age rating and data forms in both stores
- [S] `waddelljmw.github.io` repo with `assetlinks.json`
- [S] Check gold-api.com's terms; neutral "price list" wording in the listing
- [M] Android TWA package built; signing key stored safely
- [M] 12 testers for 14 days
- [L] iPhone: Capacitor wrapper, cloud build, signing certificates
- [M–L] iPhone: share sheet, camera, native touches (for 4.2)
- [L] iPhone: safer storage than IndexedDB. **Changes how coins are saved**: needs your OK and the 4-box check.

## Costly to change later
- **App name** in both stores.
- **Package name / bundle ID** (permanent).
- **Android signing key:** lose it and you can't update (Play App Signing lowers the risk).
- **Web address:** the Play app is tied to it; renaming the repo or moving domains moves everyone's coins.
- **Seller name:** individual shows your legal name.
- **iPhone storage:** moving from website to app means every user does Backup and Restore.
- **Free vs paid.**

## Sources
- [Apple enrollment](https://developer.apple.com/help/account/membership/program-enrollment/) · [App Review Guidelines](https://developer.apple.com/support/downloads/terms/app-review-guidelines/App-Review-Guidelines-English-UK.pdf) · [App privacy details](https://developer.apple.com/app-store/app-privacy-details/) · [Screenshot specs](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) · [Upcoming requirements](https://developer.apple.com/support/upcoming-requirements/) · [Small Business Program](https://developer.apple.com/app-store/small-business-program/) · [Encryption export](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations)
- [Play Console start](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) · [Play testing rule](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) · [Target API](https://developer.android.com/google/play/requirements/target-sdk) · [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) · [Play graphics](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) · [Play fees](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)
- [TWA (web.dev)](https://web.dev/articles/using-a-pwa-in-your-android-app) · [Capacitor storage](https://capacitorjs.com/docs/guides/storage) · [PWABuilder iOS](https://blog.pwabuilder.com/posts/publish-your-pwa-to-the-ios-app-store/) · [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
