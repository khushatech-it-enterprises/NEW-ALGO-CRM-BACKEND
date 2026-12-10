require("dotenv").config();
const mongoose = require("mongoose");
const DeviceMaster = require("../models/deviceMaster.js");

async function renameModel() {
    try {
        await mongoose.connect('mongodb+srv://Zod:Zaaves7560@cluster1.feijb.mongodb.net/AlgoMatrixCRM');
        const res = await DeviceMaster.updateMany(
            { deviceModel: "L100" },
            { $set: { deviceModel: "L400" } }
        );
        console.log(`Matched: ${res.matchedCount}, Modified: ${res.modifiedCount}`);
    } finally {
        await mongoose.disconnect();
    }
}

renameModel();