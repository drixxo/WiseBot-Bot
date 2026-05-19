const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Path to your database file
const warningsFilePath = path.join(__dirname, '../../data/warnings.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Issues a warning to a server member and logs it.')
        .addUserOption(option => 
            option.setName('target')
                .setDescription('The user you want to warn')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('reason')
                .setDescription('The reason for issuing this warning')
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers), // Requires Timeout/Mute permissions to use

    async execute(interaction) {
        const targetUser = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason') || 'No reason provided.';
        const guildId = interaction.guild.id;

        // Prevent staff from warning bots or themselves
        if (targetUser.bot) {
            return interaction.reply({ content: '❌ You cannot issue a warning to a bot.', ephemeral: true });
        }
        if (targetUser.id === interaction.user.id) {
            return interaction.reply({ content: '❌ You cannot warn yourself.', ephemeral: true });
        }

        // 1. Ensure the data folder and warnings.json file exist
        const dataDir = path.dirname(warningsFilePath);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }

        let warningsDatabase = {};
        if (fs.existsSync(warningsFilePath)) {
            try {
                warningsDatabase = JSON.parse(fs.readFileSync(warningsFilePath, 'utf-8'));
            } catch (err) {
                console.error('Error reading warnings file, resetting structure:', err);
                warningsDatabase = {};
            }
        }

        // Initialize structure for this user if they don't have warnings yet
        if (!warningsDatabase[guildId]) warningsDatabase[guildId] = {};
        if (!warningsDatabase[guildId][targetUser.id]) warningsDatabase[guildId][targetUser.id] = [];

        // 2. Build the warning object and push it into the database
        const newWarning = {
            moderatorId: interaction.user.id,
            moderatorTag: interaction.user.tag,
            reason: reason,
            timestamp: new Date().toISOString()
        };

        warningsDatabase[guildId][targetUser.id].push(newWarning);
        fs.writeFileSync(warningsFilePath, JSON.stringify(warningsDatabase, null, 4));

        const totalWarnings = warningsDatabase[guildId][targetUser.id].length;

        // 3. TRY TO DM THE USER SAFELY
        let dmSuccess = true;
        try {
            const dmEmbed = new EmbedBuilder()
                .setColor('#f1c40f') // Warning Yellow
                .setTitle(`⚠️ Warning Received`)
                .setDescription(`You have been issued a formal warning in **${interaction.guild.name}**.`)
                .addFields(
                    { name: '📋 Reason', value: reason },
                    { name: '🔢 Total Infractions', value: `${totalWarnings}`, inline: true }
                )
                .setTimestamp();

            await targetUser.send({ embeds: [dmEmbed] });
        } catch (err) {
            // Handles cases where users have their DMs locked or privacy settings turned on
            dmSuccess = false;
            console.log(`Could not send warning DM to ${targetUser.tag} due to their privacy settings.`);
        }

        // 4. LOG THE ACTION TO YOUR STAFF CHANNEL
        // Looks for a channel named moderation-logs or logs just like your anti-scam feature
        const logChannel = interaction.guild.channels.cache.find(ch => ch.name === 'moderation-logs' || ch.name === 'logs');
        
        const staffLogEmbed = new EmbedBuilder()
            .setColor('#f39c12')
            .setTitle('📝 User Warned')
            .addFields(
                { name: 'Target User', value: `${targetUser} (${targetUser.id})`, inline: true },
                { name: 'Moderator', value: `${interaction.user} (${interaction.user.id})`, inline: true },
                { name: 'Reason', value: reason },
                { name: 'Total Warnings', value: `${totalWarnings}`, inline: true },
                { name: 'DM Delivered', value: dmSuccess ? '✅ Yes' : '❌ No (DMs Locked)', inline: true }
            )
            .setTimestamp();

        if (logChannel) {
            await logChannel.send({ embeds: [staffLogEmbed] });
        }

        // 5. Reply to the moderator who used the command
        return interaction.reply({ 
            content: `✅ Successfully warned **${targetUser.tag}** (Total Warnings: ${totalWarnings}).${dmSuccess ? '' : ' *(Could not send DM notification due to user privacy settings)*'}`, 
            ephemeral: true 
        });
    }
};