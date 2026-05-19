const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Bulk delete messages')
        .addIntegerOption(opt => opt.setName('amount').setDescription('Number of messages to clear (1-100)').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interaction) {
        try {
            await interaction.deferReply({ flags: 64 });
            const amount = interaction.options.getInteger('amount');

            if (amount < 1 || amount > 100) {
                return interaction.editReply({ content: '❌ Please provide an amount between 1 and 100.' });
            }

            const deleted = await interaction.channel.bulkDelete(amount, true).catch(err => {
                console.error(err);
                return null;
            });

            if (!deleted) {
                return interaction.editReply({ content: '❌ Failed to delete messages. Old messages (14+ days) cannot be bulk cleared.' });
            }

            await interaction.editReply({ content: `🧹 Cleared **${deleted.size}** messages successfully.` });

            const logChannelId = '1499418496616894714'; // 🛑 REPLACE THIS
            const logChannel = interaction.guild.channels.cache.get(logChannelId);

            if (logChannel) {
                const logEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('Case: Message Purge')
                    .setDescription(`**Moderator:** ${interaction.user}\n**Channel:** ${interaction.channel}\n**Messages Cleared:** ${deleted.size}`)
                    .setTimestamp();
                await logChannel.send({ embeds: [logEmbed] });
            }
        } catch (err) {
            console.error(err);
        }
    }
};