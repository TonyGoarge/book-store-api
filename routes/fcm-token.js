const express = require("express");
const asyncHandler = require("express-async-handler");
const router = express.Router();
const { verifyToken } = require("../middleewares/verifyToken");
const { Khadem } = require("../models/Khadem");

/**
 * @desc   Save the device FCM token of the logged-in khadem
 * @route  PUT /api/fcm-token      body: { fcmToken }
 * @access private
 */
router.put(
  "/",
  verifyToken,
  asyncHandler(async (req, res) => {
    const token = String(req.body.fcmToken || "").trim();
    if (token.length < 20) return res.status(400).json({ message: "invalid fcmToken" });

    // نفس الجهاز لو اتسجل بحساب تاني: نشيله من الحساب القديم عشان الإشعار ميروحش لشخص غلط
    await Khadem.updateMany({ fcmToken: token, _id: { $ne: req.user.id } }, { $set: { fcmToken: null } });
    await Khadem.findByIdAndUpdate(req.user.id, { $set: { fcmToken: token } });

    res.status(200).json({ message: "fcm token saved" });
  })
);

module.exports = router;