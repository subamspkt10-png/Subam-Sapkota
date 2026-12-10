/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
const mongoose = require("mongoose");

const deliverySchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    receivedQuantity: {
        type: Number,
        required: true,
        min: 0.01
    },
    deliveryDate: {
        type: Date,
        required: true,
        default: Date.now
    },
    receivedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    previousStock: {
        type: Number,
        required: true,
        min: 0
    },
    updatedStock: {
        type: Number,
        required: true,
        min: 0
    }
}, {
    timestamps: true,
    strict: "throw"
});

module.exports = mongoose.model("Delivery", deliverySchema);