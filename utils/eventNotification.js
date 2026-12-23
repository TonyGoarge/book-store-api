const admin = require("firebase-admin");
const { Khadem } = require("../models/Khadem");

const BAD_TOKEN_CODES = [
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
];

function whenText(date) {
  return new Date(date).toLocaleString("ar-EG", {
    timeZone: "Africa/Cairo",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * بيبعت FCM لكل الخدام اللي بيطابقوا الـquery. مش بيرمي error أبداً.
 */
async function sendToKhadem(query, notification, data) {
  try {
    if (!admin.apps.length) {
      console.warn("[push] firebase-admin is not initialized, skipping notification");
      return { sent: 0, tokens: 0 };
    }

    const khadems = await Khadem.find({
      ...query,
      isDeleted: { $ne: true },
      fcmToken: { $nin: [null, ""] },
    }).select("fcmToken");
    const tokens = [...new Set(khadems.map((k) => k.fcmToken))];
    if (!tokens.length) {
      console.warn("[push] no recipients with an fcmToken");
      return { sent: 0, tokens: 0 };
    }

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
        if (!r.success) {
          console.warn("[push] failed:", r.error?.code);
          if (BAD_TOKEN_CODES.includes(r.error?.code)) badTokens.push(chunk[idx]);
        }
      });
    }

    if (badTokens.length)
      await Khadem.updateMany({ fcmToken: { $in: badTokens } }, { $set: { fcmToken: null } });

    console.log(`[push] sent ${sent}/${tokens.length}`);
    return { sent, tokens: tokens.length };
  } catch (err) {
    console.error("[push] notification failed:", err.message);
    return { sent: 0, tokens: 0 };
  }
}

/** ايفنت جديد: نفس الكنيسة (+ الخدمات المحددة + الأدمن) */
async function notifyNewEvent(event) {
  const query = { church: event.church };
  if (event.services?.length) {
    query.$or = [{ service: { $in: event.services } }, { isAdmin: true }];
  }
  return sendToKhadem(
    query,
    { title: "ايفنت جديد", body: `${event.title} • ${whenText(event.startDate)}` },
    { type: "event", eventId: String(event._id) }
  );
}

/** رحلة / مؤتمر جديد: نفس الكنيسة + خدام قطاع الخدمة + الأدمن */
async function notifyNewTrip(trip) {
  const query = { church: trip.church };
  if (trip.serviceSector) {
    query.$or = [{ service: trip.serviceSector }, { isAdmin: true }];
  }
  return sendToKhadem(
    query,
    {
      title: trip.type === "conference" ? "مؤتمر جديد" : "رحلة جديدة",
      body: `${trip.title} • ${whenText(trip.startDate)}`,
    },
    { type: "trip", tripId: String(trip._id) }
  );
}

module.exports = { notifyNewEvent, notifyNewTrip };