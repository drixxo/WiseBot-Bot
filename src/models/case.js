const mongoose = require('mongoose');

const caseSchema = new mongoose.Schema({
  guildId: String,
  userId: String,
  moderatorId: String,
  action: String,
  reason: String,
  caseId: Number,
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Case', caseSchema);