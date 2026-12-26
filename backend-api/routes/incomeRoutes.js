const express = require("express");

const {
  createIncome,
  getIncome,
  updateIncome,
  deleteIncome
} = require("../controllers/incomeController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// Create Income
router.post("/", protect, createIncome);

// Get User Income
router.get("/", protect, getIncome);

// Update Income
router.put("/:id", protect, updateIncome);

// Delete Income
router.delete("/:id", protect, deleteIncome);

module.exports = router;
