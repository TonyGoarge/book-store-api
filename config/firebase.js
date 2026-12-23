const admin = require("firebase-admin");

/**
 * تهيئة firebase-admin مرة واحدة.
 * الـservice account بييجي من متغير بيئة FIREBASE_SERVICE_ACCOUNT:
 * الأفضل base64 للـJSON (بيتفادى مشاكل الـ\n والعلامات). JSON خام برضه شغال.
 * (dotenv بيتحمّل في app.js قبل ما الملف ده يتعمله require)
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
    console.log("[firebase] initialized, project:", serviceAccount.project_id);
  } catch (err) {
    console.error("[firebase] init failed:", err.message);
  }
}

init();

module.exports = admin;