const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Steps back two levels (out of moderation, out of commands) to find src/data/warnings.json
const warningsFilePath = path.join(__dirname, '../../data/warnings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warnings')
        .setDescription('Check a user\'s warning history')
        .addUserOption(opt => 
            opt.setName('target')
                .setDescription('User to check history for')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Only staff can use this

    async execute(interaction) {
        try {
            // Acknowledge the interaction privately (ephemeral)
            await interaction.deferReply({ flags: 64 });
            
            const user = interaction.options.getUser('target');

            // Read the database file safely
            let warningsData = {};
            if (fs.existsSync(warningsFilePath)) {
                warningsData = JSON.parse(fs.readFileSync(warningsFilePath, 'utf-8'));
            }

            // Get the target user's warnings array, or default to an empty list if clean
            const userWarns = warningsData[user.id] || [];

            // Create the history layout card
            const historyEmbed = new EmbedBuilder()
                .setColor('#3498db') // Soft blue color
                .setTitle(`Warning History for ${user.tag}`)
                .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                .setDescription(`Total Infractions: **${userWarns.length}**`)
                .setTimestamp();

            if (userWarns.length === 0) {
                historyEmbed.setDescription('✅ This user has a clean record! No warnings found.');
            } else {
                // Loop through and display up to the last 10 warnings
                userWarns.slice(-10).forEach((warn, index) => {
                    // Convert the saved timestamp into a dynamic Discord timestamp format (<t:timestamp:R>)
                    const dynamicTime = Math.floor(new Date(warn.timestamp).getTime() / 1000);
                    
                    historyEmbed.addFields({
                        name: `⚠️ Warning #${index + 1}`,
                        value: `**Moderator:** <@${warn.moderatorId}>\n**Reason:** ${warn.reason}\n**Date:** <t:${dynamicTime}:R>`
                    });
                });
            }

            // Send the completed data sheet back to the staff member
            await interaction.editReply({ embeds: [historyEmbed] });

        } catch (err) {
            console.error("Warnings lookup command crashed:", err);
            
            try {
                await interaction.editReply({ content: '❌ Failed to look up user warning history.' });
            } catch {}
        }
    }
};