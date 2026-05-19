const fs = require("fs");
const path = require("path");

module.exports = (client) => {
  const folders = fs.readdirSync("./src/commands");

  for (const folder of folders) {
    const files = fs.readdirSync(`./src/commands/${folder}`);

    for (const file of files) {
      if (!file.endsWith(".js")) continue;

      const command = require(`../commands/${folder}/${file}`);

      if (!command.name || !command.execute) {
        console.log(`❌ Invalid command: ${file}`);
        continue;
      }

      client.commands.set(command.name, command);
      console.log(`✅ Loaded command: ${command.name}`);
    }
  }
};