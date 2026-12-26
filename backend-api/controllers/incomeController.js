const Income = require("../models/Income");

// Create Income
const createIncome = async (req, res) => {
  try {
    const { amount, source, description, date } = req.body;

    const income = await Income.create({
      user: req.user.userId,
      amount,
      source,
      description,
      date
    });

    res.status(201).json({
      success: true,
      message: "Income created successfully",
      income
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get User Income
const getIncome = async (req, res) => {
  try {
    const income = await Income.find({
      user: req.user.userId
    }).sort({ date: -1 });

    res.status(200).json({
      success: true,
      count: income.length,
      income
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update Income
const updateIncome = async (req, res) => {
  try {
    const { amount, source, description, date } = req.body;

    const income = await Income.findOne({
      _id: req.params.id,
      user: req.user.userId
    });

    if (!income) {
      return res.status(404).json({
        success: false,
        message: "Income not found"
      });
    }

    income.amount = amount ?? income.amount;
    income.source = source ?? income.source;
    income.description = description ?? income.description;
    income.date = date ?? income.date;

    await income.save();

    res.status(200).json({
      success: true,
      message: "Income updated successfully",
      income
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete Income
const deleteIncome = async (req, res) => {
  try {
    const income = await Income.findOneAndDelete({
      _id: req.params.id,
      user: req.user.userId
    });

    if (!income) {
      return res.status(404).json({
        success: false,
        message: "Income not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Income deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  createIncome,
  getIncome,
  updateIncome,
  deleteIncome
};