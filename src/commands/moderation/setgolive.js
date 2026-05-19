const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');

const streamersFilePath = path.join(__dirname, '../../data/streamers.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setgo-live')
        .setDescription('Sets a custom Go-Live message for a specific Twitch streamer.')
        .addStringOption(option =>
            option.setName('twitch-name')
                .setDescription('The exact Twitch username of the streamer')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('message')
                .setDescription('The custom alert message. Use {user} to mention them.')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const twitchName = interaction.options.getString('twitch-name').toLowerCase();
        const customMessage = interaction.options.getString('message');

        // Ensure directory and file exist
        const dataDir = path.dirname(streamersFilePath);
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

        let streamersData = {};
        if (fs.existsSync(streamersFilePath)) {
            try {
                const fileContent = fs.readFileSync(streamersFilePath, 'utf-8');
                streamersData = JSON.parse(fileContent);
                
                // If your old file was just a basic array list, reset it to an object structure cleanly
                if (Array.isArray(streamersData)) {
                    const converted = {};
                    streamersData.forEach(name => { converted[name] = { customMessage: null }; });
                    streamersData = converted;
                }
            } catch (err) {
                streamersData = {};
            }
        }

        // Initialize or update the streamer profile entry data
        if (!streamersData[twitchName]) {
            streamersData[twitchName] = {};
        }
        streamersData[twitchName].customMessage = customMessage;

        fs.writeFileSync(streamersFilePath, JSON.stringify(streamersData, null, 4));

        return interaction.reply({
            content: `✅ Custom Go-Live message updated for **${twitchName}**!\n\n**Preview:**\n${customMessage.replace('{user}', twitchName)}`,
            ephemeral: true
        });
    }
};