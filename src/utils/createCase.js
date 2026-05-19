const Case = require('../models/case');

module.exports = async (guildId, data) => {
  const latestCase = await Case.find({ guildId }).sort({ caseId: -1 }).limit(1);
  const caseId = latestCase.length ? latestCase[0].caseId + 1 : 1;

  const newCase = new Case({
    guildId,
    caseId,
    ...data
  });

  await newCase.save();
  return newCase;
};