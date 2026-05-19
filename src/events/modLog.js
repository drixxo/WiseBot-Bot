const GuildConfig = require("../models/guildConfig");

module.exports = async (client, guild, embed) => {
  const config = await GuildConfig.findOne({ guildId: guild.id });
  if (!config?.modLogChannelId) return;

  const channel = guild.channels.cache.get(config.modLogChannelId);
  if (!channel) return;

  channel.send({ embeds: [embed] }).catch(() => {});
};