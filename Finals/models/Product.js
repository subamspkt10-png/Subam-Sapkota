/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
    productName: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: [
            "Cleaning Tools",
            "PPE",
            "Chemicals",
            "Janitor",
            "Safety Equipments"
        ]
    },
    unit: {
        type: String,
        required: true
    },
    minimumStock: {
        type: Number,
        required: true,
        min: 0
    },
    currentStock: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    },
    usedWeekly: {
        type: Number,
        min: 0,
        default: 0
    },
    orderingAmount: {
        type: Number,
        required: true,
        min: 1
    },
    openingStock: {
        type: Number,
        min: 0,
        default: null
    },
    weekStart: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    strict: "throw"
});

module.exports = mongoose.model("Product", productSchema);