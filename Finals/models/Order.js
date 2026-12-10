/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    orderQuantity: {
        type: Number,
        required: true,
        min: 0.01
    },
    stockAtOrder: {
        type: Number,
        required: true,
        min: 0
    },
    minimumStock: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ["Pending", "Ordered", "Received", "Cancelled"],
        default: "Pending"
    },
    requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    orderDate: {
        type: Date,
        default: Date.now
    },
    receivedDate: {
        type: Date,
        default: null
    }
}, {
    timestamps: true,
    strict: "throw"
});

orderSchema.index(
    { product: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: { $in: ["Pending", "Ordered"] }
        }
    }
);

module.exports = mongoose.model("Order", orderSchema);