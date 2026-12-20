const express = require("express");
const router = express.Router();
const { verifyToken, verifyTokenAndAdmin } = require("../middleewares/verifyToken");
const {
  getAllEvents, getEventById, createEvent, updateEvent, deleteEvent,
} = require("../controllers/eventController");

// /api/events
router.route("/").get(verifyToken, getAllEvents).post(verifyTokenAndAdmin, createEvent);

// /api/events/:id
router
  .route("/:id")
  .get(verifyToken, getEventById)
  .put(verifyTokenAndAdmin, updateEvent)
  .delete(verifyTokenAndAdmin, deleteEvent);

module.exports = router;