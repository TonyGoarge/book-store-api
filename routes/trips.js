const express = require("express");
const mongoose = require("mongoose");
const asyncHandler = require("express-async-handler");
const router = express.Router();
const { verifyToken, verifyTokenAndAdmin } = require("../middleewares/verifyToken");
const upload = require("../middleewares/multer");
const { Trip } = require("../models/Trip");
const { Khadem } = require("../models/Khadem");
const {
  getAllTrips, getTripsByMyService, getTripById, createTrip, updateTrip, deleteTrip,
  uploadTripImages, removeTripImage, getTripSummary,
} = require("../controllers/tripController");
const {
  getParticipants, addParticipant, updateParticipant, deleteParticipant,
  deletePayment, getReceipt, getWhatsappReminder, recordQuickPayment,
} = require("../controllers/tripParticipantController");

// أي مسار على رحلة معينة (/:id/...) لازم تكون الرحلة من كنيسة الخادم الحالي.
// لو لأ بيرجع 404 عشان مفيش حد يعرف إن الرحلة موجودة في كنيسة تانية.
const ensureTripSameChurch = asyncHandler(async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(404).json({ message: "trip not found" });

  const [trip, me] = await Promise.all([
    Trip.findById(req.params.id).select("church"),
    Khadem.findById(req.user.id).select("church"),
  ]);
  if (!trip || !me?.church || trip.church !== me.church)
    return res.status(404).json({ message: "trip not found" });

  next();
});

// /api/trips
router.route("/").get(verifyToken, getAllTrips).post(verifyTokenAndAdmin, createTrip);

// /api/trips/my-service  — trips filtered by the logged-in khadem's service sector
// MUST be registered before /:id to avoid param collision
router.get("/my-service", verifyToken, getTripsByMyService);

// كل اللي تحت دي (/:id/...) محمي بفحص الكنيسة
router.use("/:id", verifyToken, ensureTripSameChurch);

// /api/trips/:id
router.route("/:id").get(getTripById).put(verifyTokenAndAdmin, updateTrip).delete(verifyTokenAndAdmin, deleteTrip);

router.get("/:id/summary", getTripSummary);
router.route("/:id/images")
  .post(verifyTokenAndAdmin, upload.array("images", 5), uploadTripImages)
  .delete(verifyTokenAndAdmin, removeTripImage);

// Participants
router.route("/:id/participants").get(getParticipants).post(verifyTokenAndAdmin, addParticipant);
router.route("/:id/participants/:participantId")
  .put(verifyTokenAndAdmin, updateParticipant)
  .delete(verifyTokenAndAdmin, deleteParticipant);

// Payments (supervisor-collector check happens inside controller)
router.post("/:id/payments", recordQuickPayment);
router.delete("/:id/participants/:participantId/payments/:paymentId", verifyTokenAndAdmin, deletePayment);
router.get("/:id/participants/:participantId/receipt", getReceipt);
router.get("/:id/participants/:participantId/reminder", getWhatsappReminder);

module.exports = router;