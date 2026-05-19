const automod = require("../automod/automod");

module.exports = async (client, message) => {
  if (message.author.bot) return;

  // AUTOMOD FIRST
  automod(client, message);

  const prefix = "!";
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();

  const command = client.commands.get(commandName);
  if (!command) return;

  command.execute(client, message, args);
};