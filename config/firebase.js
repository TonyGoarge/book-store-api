import dotenv from "dotenv";
dotenv.config();
const admin = require("firebase-admin");

/**
 * تهيئة firebase-admin مرة واحدة.
 * الـservice account بييجي من متغير بيئة FIREBASE_SERVICE_ACCOUNT:
 * إما JSON كامل (سطر واحد) أو base64 للـJSON. (على Vercel: Settings → Environment Variables)
 */
function init() {
  if (admin.apps.length) return;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    console.warn("[firebase] FIREBASE_SERVICE_ACCOUNT is not set, push notifications are disabled");
    return;
  }
  try {
    const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const serviceAccount = JSON.parse(json);
    if (serviceAccount.private_key) {
      serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
    }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    console.log("[firebase] initialized");
  } catch (err) {
    console.error("[firebase] init failed:", err.message);
  }
}

init();

module.exports = admin;