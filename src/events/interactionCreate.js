const { Events, MessageFlags } = require('discord.js');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        if (!interaction.isChatInputCommand()) return;

        // 1. Tell Discord to wait immediately (The 3-second timer fix)
        try {
            await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });
        } catch (err) {
            return console.error("⏱️ Discord timed out before the bot could answer.");
        }

        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            // 2. Run the command logic
            await command.execute(interaction);
        } catch (error) {
            console.error(`❌ Execution error in ${interaction.commandName}:`, error);
            await interaction.editReply({ 
                content: 'There was an error while executing this command!' 
            }).catch(() => null);
        }
    },
};