/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true
    },
    username: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    role: {
        type: String,
        enum: ["employee", "supervisor"],
        default: "employee"
    }
}, {
    timestamps: true,
    strict: "throw"
});

module.exports = mongoose.model("User", userSchema);