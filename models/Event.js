const mongoose = require("mongoose");
const Joi = require("joi");

const EventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000 },
    church: { type: String, required: true, trim: true }, // بيتحط من السيرفر (كنيسة اللي عمل الايفنت)
    // الخدمات المستهدفة. فاضية = الايفنت لكل خدام الكنيسة.
    services: { type: [String], default: [] },
    location: { type: String, trim: true, maxlength: 300 },
    startDate: { type: Date, required: true }, // التاريخ + الوقت
    endDate: { type: Date },
    status: { type: String, enum: ["active", "cancelled"], default: "active" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Khadem" },
  },
  { timestamps: true }
);
EventSchema.index({ church: 1, startDate: 1 });

const Event = mongoose.model("Event", EventSchema);

const base = {
  title: Joi.string().trim().max(200),
  description: Joi.string().trim().max(2000).allow(""),
  services: Joi.array().items(Joi.string().trim().min(1)).max(30),
  location: Joi.string().trim().max(300).allow(""),
  startDate: Joi.date(),
  endDate: Joi.date().min(Joi.ref("startDate")),
  status: Joi.string().valid("active", "cancelled"),
};

function validateCreateEvent(obj) {
  return Joi.object(base).fork(["title", "startDate"], (s) => s.required()).validate(obj);
}
function validateUpdateEvent(obj) {
  return Joi.object(base).min(1).validate(obj);
}

module.exports = { Event, validateCreateEvent, validateUpdateEvent };