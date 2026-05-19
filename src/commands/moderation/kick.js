const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a user from the server')
        .addUserOption(opt => opt.setName('target').setDescription('User to kick').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for kick'))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    async execute(interaction) {
        try {
            await interaction.deferReply({ flags: 64 });
            const user = interaction.options.getUser('target');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = interaction.options.getMember('target');

            if (!member) return interaction.editReply({ content: '❌ User is not in this server.' });
            if (!member.kickable) return interaction.editReply({ content: '❌ I cannot kick this user. Check role order.' });

            await member.kick(reason);
            await interaction.editReply({ content: `👢 **${user.tag}** has been kicked.` });

            const logChannelId = '1499418496616894714'; // 🛑 REPLACE THIS
            const logChannel = interaction.guild.channels.cache.get(logChannelId);

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#e74c3c')
                    .setTitle('Case: Kick')
                    .setDescription(`**Target:** ${user} (${user.id})\n**Moderator:** ${interaction.user} (${interaction.user.id})\n**Reason:** ${reason}`)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }
        } catch (err) {
            console.error(err);
        }
    }
};