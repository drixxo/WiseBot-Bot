const fs = require("fs");
const path = require("path");

module.exports = (client) => {
  const files = fs.readdirSync(path.join(__dirname, "../events"));

  for (const file of files) {
    const event = require(`../events/${file}`);
    const name = file.split(".")[0];

    client.on(name, (...args) => event(client, ...args));
  }
};