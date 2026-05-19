require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');

async function deploy() {
    const commands = [];
    const commandsPath = path.join(__dirname, 'commands');

    function load(dir) {
        const files = fs.readdirSync(dir);

        for (const file of files) {
            const full = path.join(dir, file);

            if (fs.statSync(full).isDirectory()) {
                load(full);
            } else if (file.endsWith('.js')) {
                const cmd = require(full);
                if (cmd.data) commands.push(cmd.data.toJSON());
            }
        }
    }

    load(commandsPath);

    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

    console.log('🔄 Syncing commands...');

    try {
        await rest.put(
            Routes.applicationGuildCommands(
                process.env.CLIENT_ID,
                process.env.GUILD_ID
            ),
            { body: commands }
        );
        console.log('✅ Commands deployed.');
    } catch (error) {
        console.error('Error deploying commands:', error);
    }
}

module.exports = deploy;