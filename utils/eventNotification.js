const admin = require("firebase-admin");
const { Khadem } = require("../models/Khadem");

const BAD_TOKEN_CODES = [
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
];

/**
 * يبعت FCM للخدام المستهدفين (نفس الكنيسة + الخدمات المحددة) لما يتعمل ايفنت جديد.
 * مش بيرمي error أبداً: لو الإرسال فشل الايفنت يفضل متسجل.
 */
async function notifyNewEvent(event) {
  try {
    if (!admin.apps.length) {
      console.warn("[events] firebase-admin is not initialized, skipping notification");
      return { sent: 0 };
    }

    // خدام نفس الكنيسة. لو الايفنت ليه خدمات محددة: الخدام اللي خدمتهم ضمنها + الأدمن.
    const query = {
      church: event.church,
      isDeleted: false,
      fcmToken: { $nin: [null, ""] },
    };
    if (event.services?.length) {
      query.$or = [{ service: { $in: event.services } }, { isAdmin: true }];
    }
    const khadems = await Khadem.find(query).select("fcmToken");
    const tokens = [...new Set(khadems.map((k) => k.fcmToken))];
    if (!tokens.length) return { sent: 0 };

    const when = new Date(event.startDate).toLocaleString("ar-EG", {
      timeZone: "Africa/Cairo",
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "numeric",
      minute: "2-digit",
    });

    const notification = { title: "ايفنت جديد", body: `${event.title} • ${when}` };
    const data = { type: "event", eventId: String(event._id) };

    let sent = 0;
    const badTokens = [];
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      const res = await admin.messaging().sendEachForMulticast({
        tokens: chunk,
        notification,
        data,
        android: { priority: "high" },
      });
      sent += res.successCount;
      res.responses.forEach((r, idx) => {
        if (!r.success && BAD_TOKEN_CODES.includes(r.error?.code)) badTokens.push(chunk[idx]);
      });
    }

    if (badTokens.length)
      await Khadem.updateMany({ fcmToken: { $in: badTokens } }, { $set: { fcmToken: null } });

    return { sent };
  } catch (err) {
    console.error("[events] notification failed:", err.message);
    return { sent: 0 };
  }
}

module.exports = { notifyNewEvent };