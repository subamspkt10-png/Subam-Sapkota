/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
const mongoose = require("mongoose");

const inventoryRecordSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    openingStock: {
        type: Number,
        required: true,
        min: 0
    },
    receivedStock: {
        type: Number,
        required: true,
        min: 0
    },
    closingStock: {
        type: Number,
        required: true,
        min: 0
    },
    usedWeekly: {
        type: Number,
        required: true,
        min: 0
    },
    periodStart: {
        type: Date,
        required: true
    },
    periodEnd: {
        type: Date,
        required: true
    },
    countedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {
    timestamps: true,
    strict: "throw"
});

module.exports = mongoose.model(
    "InventoryRecord", inventoryRecordSchema
);