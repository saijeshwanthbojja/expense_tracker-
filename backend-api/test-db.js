const dns = require("dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
require("dotenv").config();

console.log("Testing MongoDB connection...");

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connection successful!");
    process.exit(0);
  })
  .catch((error) => {
    console.log("❌ MongoDB connection failed:");
    console.log(error);
    process.exit(1);
  });