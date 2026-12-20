const asyncHandler = require("express-async-handler");
const { Event, validateCreateEvent, validateUpdateEvent } = require("../models/Event");
const { Khadem } = require("../models/Khadem");
const { notifyNewEvent } = require("../utils/eventNotification");

const NO_SERVICES = [{ services: { $exists: false } }, { services: { $size: 0 } }];

/**
 * قواعد الظهور:
 *  - الايفنت بيظهر بس لخدام نفس الكنيسة.
 *  - لو الايفنت ليه خدمات محددة: بيظهر بس للخدام اللي خدمتهم ضمنها.
 *  - لو مفيش خدمات: بيظهر لكل الكنيسة.
 *  - الأدمن بيشوف كل ايفنتات كنيسته (عشان يقدر يعدّل ويحذف).
 */
function canSee(event, me, isAdmin) {
  if (me?.church && event.church !== me.church) return false;
  if (isAdmin) return true;
  if (!event.services?.length) return true;
  return !!me?.service && event.services.includes(me.service);
}

function visibilityClauses(me, isAdmin) {
  const filter = {};
  const and = [];
  if (me?.church) filter.church = me.church;
  if (!isAdmin) {
    const or = [...NO_SERVICES];
    if (me?.service) or.push({ services: me.service }); // بيطابق لو الـarray فيها الخدمة
    and.push({ $or: or });
  }
  return { filter, and };
}

/**
 * @desc   Get events visible to me (filters: upcoming, status) + pagination
 * @route  GET /api/events
 * @access private (any servant)
 */
const getAllEvents = asyncHandler(async (req, res) => {
  const { upcoming, status, pageNumber = 1, limit = 10 } = req.query;
  const me = await Khadem.findById(req.user.id).select("church service");

  const { filter, and } = visibilityClauses(me, req.user.isAdmin);
  if (status) filter.status = status;
  if (upcoming === "true") {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    and.push({
      $or: [{ endDate: { $gte: now } }, { endDate: null, startDate: { $gte: startOfToday } }],
    });
  }
  if (and.length) filter.$and = and;

  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort({ startDate: 1 })
      .skip((pageNumber - 1) * limit)
      .limit(Number(limit)),
    Event.countDocuments(filter),
  ]);
  res.status(200).json({ events, total, page: Number(pageNumber), pages: Math.ceil(total / limit) });
});

/**
 * @desc   Get event by id (لو مش من حقك تشوفه بيرجع 404)
 * @route  GET /api/events/:id
 * @access private
 */
const getEventById = asyncHandler(async (req, res) => {
  const [event, me] = await Promise.all([
    Event.findById(req.params.id),
    Khadem.findById(req.user.id).select("church service"),
  ]);
  if (!event || !canSee(event, me, req.user.isAdmin))
    return res.status(404).json({ message: "event not found" });
  res.status(200).json(event);
});

/**
 * @desc   Create event for my church (+ optional services) and notify the targeted servants
 * @route  POST /api/events
 * @access private (admin only)
 */
const createEvent = asyncHandler(async (req, res) => {
  const { error } = validateCreateEvent(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const me = await Khadem.findById(req.user.id).select("church");
  if (!me) return res.status(404).json({ message: "khadem not found" });
  if (!me.church) return res.status(400).json({ message: "your account has no church assigned" });

  const services = [...new Set((req.body.services || []).map((s) => s.trim()))];
  const event = await Event.create({
    ...req.body,
    services,
    church: me.church,
    createdBy: req.user.id,
  });

  // لازم نستنى الإرسال قبل الرد: على Vercel الدالة بتتقفل أول ما نرد
  await notifyNewEvent(event);

  res.status(201).json(event);
});

/**
 * @desc   Update event (الكنيسة مبتتغيرش)
 * @route  PUT /api/events/:id
 * @access private (admin only)
 */
const updateEvent = asyncHandler(async (req, res) => {
  const { error } = validateUpdateEvent(req.body);
  if (error) return res.status(400).json({ message: error.details[0].message });

  const me = await Khadem.findById(req.user.id).select("church");
  const body = { ...req.body };
  if (body.services) body.services = [...new Set(body.services.map((s) => s.trim()))];

  const event = await Event.findOneAndUpdate(
    { _id: req.params.id, church: me?.church },
    { $set: body },
    { new: true, runValidators: true }
  );
  if (!event) return res.status(404).json({ message: "event not found" });
  res.status(200).json(event);
});

/**
 * @desc   Delete event
 * @route  DELETE /api/events/:id
 * @access private (admin only)
 */
const deleteEvent = asyncHandler(async (req, res) => {
  const me = await Khadem.findById(req.user.id).select("church");
  const event = await Event.findOneAndDelete({ _id: req.params.id, church: me?.church });
  if (!event) return res.status(404).json({ message: "event not found" });
  res.status(200).json({ message: "event has been deleted" });
});

module.exports = { getAllEvents, getEventById, createEvent, updateEvent, deleteEvent };