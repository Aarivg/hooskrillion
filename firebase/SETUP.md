# Turning on the shared leaderboard (public site)

1. Go to https://console.firebase.google.com → **Create a project** → name it `hooskrillion` → turn Google Analytics **off**.
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable**.
3. **Build → Firestore Database → Create database** → *Production mode* → location `nam5 (us-central)` or `us-east1`.
4. In Firestore, open the **Rules** tab, replace everything with `firebase/firestore.rules` from this repo, and click **Publish**.
5. **Project settings (gear) → Your apps → Web (`</>`)** → nickname `hooskrillion` → **Register app** (no hosting). Copy the `firebaseConfig` object.
6. Paste it into `js/config.js` as `const FIREBASE_CONFIG={...};`, commit and push. The site redeploys on its own.
7. **Authentication → Settings → Authorized domains** → add `aarivg.github.io`.

To remove a leaderboard entry, delete its document under **Firestore → plays**.
