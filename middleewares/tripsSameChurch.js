const mongoose = require("mongoose");
const asyncHandler = require("express-async-handler");
const { Trip } = require("../models/Trip");
const { Khadem } = require("../models/Khadem");

// أي مسار على رحلة لازم تكون من كنيسة الخادم الحالي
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