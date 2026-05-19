const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a user from the server')
        .addUserOption(opt => opt.setName('target').setDescription('User to ban').setRequired(true))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for ban'))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        try {
            await interaction.deferReply({ flags: 64 });
            const user = interaction.options.getUser('target');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const member = interaction.options.getMember('target');

            if (member && !member.bannable) {
                return interaction.editReply({ content: '❌ I cannot ban this user. Check role order.' });
            }

            await interaction.guild.members.ban(user, { reason: reason });
            await interaction.editReply({ content: `🔨 **${user.tag}** has been banned.` });

            const logChannelId = '1499418496616894714'; // 🛑 REPLACE THIS
            const logChannel = interaction.guild.channels.cache.get(logChannelId);

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#ad1457')
                    .setTitle('Case: Ban')
                    .setDescription(`**Target:** ${user} (${user.id})\n**Moderator:** ${interaction.user} (${interaction.user.id})\n**Reason:** ${reason}`)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }
        } catch (err) {
            console.error(err);
        }
    }
};