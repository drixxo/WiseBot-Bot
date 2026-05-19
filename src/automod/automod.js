module.exports = (client, message) => {
  if (message.author.bot) return;

  const content = message.content.toLowerCase();

  // 🚫 Invite block
  if (content.includes("discord.gg/")) {
    if (!message.member.permissions.has("ManageMessages")) {
      message.delete().catch(() => {});
      message.channel.send(`🚫 ${message.author}, invites are not allowed.`);
    }
  }
  
  // 🚫 Mass mentions
  if (message.mentions.users.size >= 5) {
    message.delete().catch(() => {});
    message.channel.send(`⚠️ No mass mentions allowed.`);
  }
};