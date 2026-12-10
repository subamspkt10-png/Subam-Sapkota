/**
Name: Subam Sapkota
Student Id:3182593
Final Project
 */
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("./models/User");

async function createUser() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const username = "supervisor";
        const password = process.env.INITIAL_USER_PASSWORD;

        if (!password || password.length < 12 ||
            Buffer.byteLength(password, "utf8") > 72) {
            throw new Error("Invalid initial password");
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        let user = await User.findOne({ username });

        if (user) {
            user.password = hashedPassword;
            await user.save();

            console.log("Password updated successfully");
        } else {
            user = new User({
                fullName: "Sanitation Supervisor",
                username: username,
                password: hashedPassword,
                role: "supervisor"
            });

            await user.save();

            console.log("User created successfully");
        }

    } catch (error) {
        console.error(error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createUser();