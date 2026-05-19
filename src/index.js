require('dotenv').config();
const { Client, GatewayIntentBits, Collection, EmbedBuilder, ActivityType, REST, Routes, ActionRowBuilder, ButtonBuilder, ButtonStyle, WebhookClient } = require('discord.js');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const express = require('express');
const cors = require('cors');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection();

// JSON storage engines data pathways
const streamersFilePath = path.join(__dirname, 'data/streamers.json');
const warningsFilePath = path.join(__dirname, 'data/warnings.json');
const automodFilePath = path.join(__dirname, 'data/automod_violations.json');
const commandsFilePath = path.join(__dirname, 'data/custom_commands.json');
const bannedWordsFilePath = path.join(__dirname, 'data/banned_words.json');
const communityFilePath = path.join(__dirname, 'data/community_config.json');
const hubUsersFilePath = path.join(__dirname, 'data/hub_users.json');

let twitchAppToken = '';

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) { fs.mkdirSync(dataDir, { recursive: true }); }
if (!fs.existsSync(commandsFilePath)) fs.writeFileSync(commandsFilePath, JSON.stringify({}, null, 4));
if (!fs.existsSync(streamersFilePath)) fs.writeFileSync(streamersFilePath, JSON.stringify({ globalChannelId: null, submitChannelId: null, streamers: {} }, null, 4));
if (!fs.existsSync(bannedWordsFilePath)) fs.writeFileSync(bannedWordsFilePath, JSON.stringify(["insert_slur_here"], null, 4));
if (!fs.existsSync(automodFilePath)) fs.writeFileSync(automodFilePath, JSON.stringify({ totalViolations: 0, logs: [] }, null, 4));
if (!fs.existsSync(communityFilePath)) fs.writeFileSync(communityFilePath, JSON.stringify({}, null, 4));
if (!fs.existsSync(hubUsersFilePath)) fs.writeFileSync(hubUsersFilePath, JSON.stringify({}, null, 4));

// Load native slash components
const foldersPath = path.join(__dirname, 'commands');
if (fs.existsSync(foldersPath)) {
    const commandFolders = fs.readdirSync(foldersPath);
    for (const folder of commandFolders) {
        const commandsPath = path.join(foldersPath, folder);
        if (fs.statSync(commandsPath).isDirectory()) {
            const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
            for (const file of commandFiles) {
                const filePath = path.join(commandsPath, file);
                const command = require(filePath);
                if ('data' in command && 'execute' in command) client.commands.set(command.data.name, command);
            }
        }
    }
}

async function syncSlashCommandsWithDiscord() {
    try {
        const customCommands = JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'));
        const slashCommandsPayload = [];
        Object.keys(customCommands).forEach(id => {
            const cmd = customCommands[id];
            if (cmd.type === 'slash') slashCommandsPayload.push({ name: cmd.trigger, description: `Custom response automation layout.` });
        });
        client.commands.forEach(cmd => slashCommandsPayload.push(cmd.data.toJSON()));
        const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
        await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID), { body: slashCommandsPayload });
    } catch (err) { console.error(err); }
}

async function getTwitchAppToken() {
    try {
        const response = await axios.post('https://id.twitch.tv/oauth2/token', null, {
            params: { client_id: process.env.TWITCH_CLIENT_ID, client_secret: process.env.TWITCH_CLIENT_SECRET, grant_type: 'client_credentials' }
        });
        twitchAppToken = response.data.access_token;
    } catch (e) { console.error(e); }
}

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}!`);
    client.user.setActivity('over the server', { type: ActivityType.Watching });
    await getTwitchAppToken();
    await syncSlashCommandsWithDiscord(); 
    setInterval(checkStreams, 60000); 
});

// GUILD COMMITTED INTERFACE GATEWAYS (WELCOME AND LEAVE ENGINE)
client.on('guildMemberAdd', async member => {
    try {
        const config = JSON.parse(fs.readFileSync(communityFilePath, 'utf-8'));
        if (!config.welcomeChannelId || !config.welcomeMessage) return;
        const channel = member.guild.channels.cache.get(config.welcomeChannelId);
        if (channel) {
            const msg = config.welcomeMessage.replace(/{user}/gi, member.toString()).replace(/{count}/gi, member.guild.memberCount);
            channel.send(msg);
        }
    } catch (e) { console.error(e); }
});

client.on('guildMemberRemove', async member => {
    try {
        const config = JSON.parse(fs.readFileSync(communityFilePath, 'utf-8'));
        if (!config.welcomeChannelId || !config.leaveMessage) return;
        const channel = member.guild.channels.cache.get(config.welcomeChannelId);
        if (channel) {
            const msg = config.leaveMessage.replace(/{user}/gi, `**${member.user.tag}**`);
            channel.send(msg);
        }
    } catch (e) { console.error(e); }
});

// INTERACTION LAYER FOR SLASH AND REACTION ROLE BUTTON COMPILING
client.on('interactionCreate', async interaction => {
    if (interaction.isButton()) {
        if (interaction.customId.startsWith('rr_')) {
            const roleId = interaction.customId.split('_')[1];
            const role = interaction.guild.roles.cache.get(roleId);
            if (!role) return interaction.reply({ content: 'Target configuration role missing on server.', ephemeral: true });
            
            if (interaction.member.roles.cache.has(roleId)) {
                await interaction.member.roles.remove(roleId);
                return interaction.reply({ content: `Removed the **${role.name}** role configuration.`, ephemeral: true });
            } else {
                await interaction.member.roles.add(roleId);
                return interaction.reply({ content: `Granted you the **${role.name}** role configuration framework safely.`, ephemeral: true });
            }
        }
    }

    if (!interaction.isChatInputCommand()) return;
    const nativeCmd = client.commands.get(interaction.commandName);
    if (nativeCmd) return nativeCmd.execute(interaction).catch(() => null);

    try {
        const customDb = JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'));
        const targetID = `slash_${interaction.commandName}`;
        if (customDb[targetID]) return await interaction.reply({ content: customDb[targetID].response });
    } catch(e) {}
});

// AUTOMOD SYSTEM AND PREFIX HANDLING INTERCEPTOR LAYER
client.on('messageCreate', async message => {
    if (message.author.bot || !message.guild) return;
    const content = message.content.toLowerCase();
    const member = message.member;
    if (!member) return;

    // --- COMMUNITY USER TWITCH CHANNEL SUBMISSION INTERCEPTOR ---
    try {
        let streamersRaw = JSON.parse(fs.readFileSync(streamersFilePath, 'utf-8'));
        if (streamersRaw.submitChannelId && message.channel.id === streamersRaw.submitChannelId) {
            // Take the first clean string phrase as the suspected username
            const cleanedInput = message.content.replace(/https?:\/\/(www\.)?twitch\.tv\//gi, '').trim().split(/[\s/?]+/)[0];
            
            if (!cleanedInput || cleanedInput.length < 3 || cleanedInput.length > 25) {
                const reply = await message.reply("❌ Invalid configuration phrase. Please provide a valid Twitch username.");
                setTimeout(() => { message.delete().catch(() => null); reply.delete().catch(() => null); }, 5000);
                return;
            }

            const cleanNameLower = cleanedInput.toLowerCase();

            // Check if user profile already exists to prevent overwrite spamming
            if (streamersRaw.streamers[cleanNameLower]) {
                const reply = await message.reply(`⚠️ **@${cleanedInput}** is already registered in the auto-posting ecosystem.`);
                setTimeout(() => { message.delete().catch(() => null); reply.delete().catch(() => null); }, 5000);
                return;
            }

            // Verify the account profile actually exists on Twitch Helix APIs
            try {
                const helixRes = await axios.get(`https://api.twitch.tv/helix/users?login=${cleanNameLower}`, {
                    headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID, 'Authorization': `Bearer ${twitchAppToken}` }
                });

                if (!helixRes.data.data || helixRes.data.data.length === 0) {
                    const reply = await message.reply("❌ That profile name could not be located on Twitch networks.");
                    setTimeout(() => { message.delete().catch(() => null); reply.delete().catch(() => null); }, 5000);
                    return;
                }

                const twitchUser = helixRes.data.data[0];

                // Write creator entry safely to disk structure
                streamersRaw.streamers[cleanNameLower] = {
                    customDisplayName: twitchUser.display_name,
                    customAvatarUrl: twitchUser.profile_image_url,
                    customMessage: null,
                    channelId: null, // Resolves straight to Global alert channel assignment
                    roleId: null,
                    color: '#6441a5'
                };

                fs.writeFileSync(streamersFilePath, JSON.stringify(streamersRaw, null, 4));
                
                await message.react('✅').catch(() => null);
                const successEmbed = new EmbedBuilder()
                    .setColor('#00ffaa')
                    .setTitle('🚀 Stream Profile Sync Committed')
                    .setDescription(`Successfully linked **${twitchUser.display_name}** to the server notification system!\n\n*Live alerts will deploy automatically inside the community stream log.*`)
                    .setThumbnail(twitchUser.profile_image_url);
                
                await message.channel.send({ embeds: [successEmbed] });
                return;
            } catch (twitchErr) {
                console.error(twitchErr);
                const reply = await message.reply("⚙️ Database pipeline error validation failed. Try again shortly.");
                setTimeout(() => { reply.delete().catch(() => null); }, 5000);
                return;
            }
        }
    } catch (e) { console.error("Submission channel handling failure:", e); }

    // Custom Prefix Automation Layer Handler
    try {
        const commandsDb = JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'));
        const matchingKey = Object.keys(commandsDb).find(id => {
            const c = commandsDb[id];
            return c.type === 'prefix' && content === `${c.prefix}${c.trigger}`.toLowerCase();
        });
        if (matchingKey) return await message.channel.send(commandsDb[matchingKey].response);
    } catch(e) {}

    if (member.permissions.has('ManageMessages') || member.permissions.has('Administrator')) return;

    const dynamicBannedWords = JSON.parse(fs.readFileSync(bannedWordsFilePath, 'utf-8'));
    const containsSlur = dynamicBannedWords.some(word => content.includes(word.toLowerCase()));

    if (containsSlur) {
        try {
            await message.delete().catch(() => null);
            await member.ban({ reason: 'AutoMod Dynamic Phrase Violation' });
            
            let logDb = JSON.parse(fs.readFileSync(automodFilePath, 'utf-8') || '{"totalViolations":0,"logs":[]}');
            logDb.totalViolations += 1;
            logDb.logs.push({ timestamp: new Date().toISOString(), userId: message.author.id, guildId: message.guild.id });
            fs.writeFileSync(automodFilePath, JSON.stringify(logDb, null, 4));

            logToStaff(message.guild, '🚨 AutoMod Instant Ban', `**User:** ${message.author}\n**Reason:** Logged banned terms used.`, '#ff4757');
            return;
        } catch (err) { console.error(err); }
    }
});

async function logToStaff(guild, title, description, colorRGB) {
    const logChannel = guild.channels.cache.find(ch => ch.name === 'moderation-logs' || ch.name === 'logs');
    if (!logChannel) return;
    const embed = new EmbedBuilder().setColor(colorRGB).setTitle(title).setDescription(description).setTimestamp();
    await logChannel.send({ embeds: [embed] }).catch(() => null);
}

// TWITCH NOTIFICATION COMPILER ENGINE WITH WEBHOOK PROFILE OVERRIDES
const activeStreamsMemoryCache = new Set();
async function checkStreams() {
    if (!twitchAppToken || !fs.existsSync(streamersFilePath)) return;
    try {
        let rawConfig = JSON.parse(fs.readFileSync(streamersFilePath, 'utf-8'));
        const streamersData = rawConfig.streamers || {};
        const defaultChannelId = rawConfig.globalChannelId || process.env.TWITCH_STREAM_CHANNEL_ID;
        
        const streamersList = Object.keys(streamersData);
        if (streamersList.length === 0) return;

        const queryParams = streamersList.map(name => `user_login=${name}`).join('&');
        const response = await axios.get(`https://api.twitch.tv/helix/streams?${queryParams}`, {
            headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID, 'Authorization': `Bearer ${twitchAppToken}` }
        });

        const liveStreams = response.data.data;
        const liveUsernames = new Set();

        for (const stream of liveStreams) {
            const userLoginName = stream.user_login.toLowerCase();
            liveUsernames.add(userLoginName);

            if (!activeStreamsMemoryCache.has(userLoginName)) {
                activeStreamsMemoryCache.add(userLoginName);
                
                const streamerConfig = streamersData[userLoginName];
                const targetChannelId = streamerConfig?.channelId || defaultChannelId;
                const channel = client.channels.cache.get(targetChannelId);
                
                if (channel) {
                    const channelUrl = `https://twitch.tv/${userLoginName}`;
                    let roleMentionPrefix = streamerConfig?.roleId ? `<@&${streamerConfig.roleId}> ` : '';
                    let pingContent = `${roleMentionPrefix}🔔 **${stream.user_name}** went live!`; 
                    
                    if (streamerConfig?.customMessage) {
                        pingContent = roleMentionPrefix + streamerConfig.customMessage
                            .replace(/{user}/gi, stream.user_name)
                            .replace(/{title}/gi, stream.title)
                            .replace(/{game}/gi, stream.game_name || 'Just Chatting')
                            .replace(/{link}/gi, channelUrl);
                    }

                    const alertEmbed = new EmbedBuilder()
                        .setColor(streamerConfig?.color || '#6441a5') 
                        .setTitle(`🎨 ${stream.user_name} is LIVE on Twitch!`)
                        .setURL(channelUrl)
                        .setDescription("Playing: " + (stream.game_name || 'Just Chatting') + "\n\n✨ " + stream.title)
                        .setImage(stream.thumbnail_url.replace('{width}', '1280').replace('{height}', '720'))
                        .setTimestamp();

                    // Webhook Execution Array to allow Profile overrides
                    try {
                        const webhooks = await channel.fetchWebhooks();
                        let webhook = webhooks.find(wh => wh.name === '_Underscore Alerts');
                        if (!webhook) {
                            webhook = await channel.createWebhook({
                                name: '_Underscore Alerts',
                                avatar: client.user.displayAvatarURL(),
                                reason: 'Automated Stream Alerts Engine Deployment'
                            });
                        }

                        await webhook.send({
                            content: pingContent,
                            embeds: [alertEmbed],
                            username: streamerConfig?.customDisplayName || stream.user_name,
                            avatarURL: streamerConfig?.customAvatarUrl || null
                        });
                    } catch (whErr) {
                        await channel.send({ content: pingContent, embeds: [alertEmbed] });
                    }
                }
            }
        }
        for (const cachedName of activeStreamsMemoryCache) { if (!liveUsernames.has(cachedName)) activeStreamsMemoryCache.delete(cachedName); }
    } catch (err) { if (err.response?.status === 401) await getTwitchAppToken(); }
}

// EXPRESS WEB API GATEWAY MODULE STRUCTURING
const app = express();
app.use(express.json());
app.use(cors());

app.get('/api/streamers', (req, res) => res.json(JSON.parse(fs.readFileSync(streamersFilePath, 'utf-8'))));

app.post('/api/streamers/global-channel', (req, res) => {
    const { globalChannelId, submitChannelId, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let data = JSON.parse(fs.readFileSync(streamersFilePath, 'utf-8'));
    if (globalChannelId !== undefined) data.globalChannelId = globalChannelId || null;
    if (submitChannelId !== undefined) data.submitChannelId = submitChannelId || null;
    fs.writeFileSync(streamersFilePath, JSON.stringify(data, null, 4));
    res.json({ success: true });
});

app.post('/api/streamers/manage', (req, res) => {
    const { action, twitchName, customDisplayName, customAvatarUrl, channelId, roleId, color, customMessage, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    
    if (!twitchName || twitchName.trim() === "") {
        return res.status(400).json({ error: "Twitch username is required." });
    }

    let data = JSON.parse(fs.readFileSync(streamersFilePath, 'utf-8'));
    const nameLower = twitchName.trim().toLowerCase();

    if (action === 'add') {
        data.streamers[nameLower] = { 
            customDisplayName: customDisplayName || null,
            customAvatarUrl: customAvatarUrl || null,
            customMessage: customMessage || null, 
            channelId: channelId || null, 
            roleId: roleId || null, 
            color: color || null 
        };
    } else { 
        delete data.streamers[nameLower]; 
    }
    fs.writeFileSync(streamersFilePath, JSON.stringify(data, null, 4));
    res.json({ success: true });
});

app.get('/api/commands', (req, res) => res.json(JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'))));

app.post('/api/commands/save', async (req, res) => {
    const { type, prefix, trigger, response, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let customDb = JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'));
    customDb[`${type}_${trigger}`] = { type, prefix, trigger, response };
    fs.writeFileSync(commandsFilePath, JSON.stringify(customDb, null, 4));
    if (type === 'slash') await syncSlashCommandsWithDiscord();
    res.json({ success: true });
});

app.post('/api/commands/delete', async (req, res) => {
    const { id, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let customDb = JSON.parse(fs.readFileSync(commandsFilePath, 'utf-8'));
    const type = customDb[id]?.type;
    delete customDb[id];
    fs.writeFileSync(commandsFilePath, JSON.stringify(customDb, null, 4));
    if (type === 'slash') await syncSlashCommandsWithDiscord();
    res.json({ success: true });
});

app.get('/api/automod/words', (req, res) => res.json(JSON.parse(fs.readFileSync(bannedWordsFilePath, 'utf-8'))));
app.get('/api/automod/logs', (req, res) => res.json(JSON.parse(fs.readFileSync(automodFilePath, 'utf-8'))));

app.post('/api/automod/words/add', (req, res) => {
    const { word, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let words = JSON.parse(fs.readFileSync(bannedWordsFilePath, 'utf-8'));
    if (!words.includes(word)) words.push(word);
    fs.writeFileSync(bannedWordsFilePath, JSON.stringify(words, null, 4));
    res.json({ success: true });
});

app.post('/api/automod/words/remove', (req, res) => {
    const { word, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let words = JSON.parse(fs.readFileSync(bannedWordsFilePath, 'utf-8'));
    words = words.filter(w => w !== word);
    fs.writeFileSync(bannedWordsFilePath, JSON.stringify(words, null, 4));
    res.json({ success: true });
});

app.get('/api/community/config', (req, res) => res.json(JSON.parse(fs.readFileSync(communityFilePath, 'utf-8'))));
app.post('/api/community/config', (req, res) => {
    const { welcomeChannelId, welcomeMessage, leaveMessage, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    fs.writeFileSync(communityFilePath, JSON.stringify({ welcomeChannelId, welcomeMessage, leaveMessage }, null, 4));
    res.json({ success: true });
});

app.post('/api/community/deploy-reaction-role', async (req, res) => {
    const { channelId, embedText, roleId, buttonText, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    
    const channel = client.channels.cache.get(channelId);
    if (!channel) return res.status(400).json({ error: "Channel not found" });

    const embed = new EmbedBuilder().setColor('#5865F2').setDescription(embedText);
    const button = new ButtonBuilder().setCustomId(`rr_${roleId}`).setLabel(buttonText).setStyle(ButtonStyle.Primary);
    const row = new ActionRowBuilder().addComponents(button);

    await channel.send({ embeds: [embed], components: [row] });
    res.json({ success: true });
});

app.post('/api/system/presence', (req, res) => {
    const { text, type, secretPassword } = req.body;
    if (secretPassword !== process.env.WEB_SECRET) return res.status(403).json({ error: "Unauthorized" });
    let act = ActivityType.Watching;
    if(type === 'Playing') act = ActivityType.Playing;
    if(type === 'Listening') act = ActivityType.Listening;
    if(type === 'Competing') act = ActivityType.Competing;
    client.user.setActivity(text, { type: act });
    res.json({ success: true });
});

app.post('/api/hub/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing required parameters." });

    const users = JSON.parse(fs.readFileSync(hubUsersFilePath, 'utf-8'));
    const normalizedUser = username.trim().toLowerCase();

    if (users[normalizedUser]) {
        return res.status(400).json({ error: "Username already registered." });
    }

    users[normalizedUser] = { displayName: username.trim(), password: password };
    fs.writeFileSync(hubUsersFilePath, JSON.stringify(users, null, 4));
    res.json({ success: true });
});

app.post('/api/hub/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing identity profiles." });

    const users = JSON.parse(fs.readFileSync(hubUsersFilePath, 'utf-8'));
    const normalizedUser = username.trim().toLowerCase();

    const account = users[normalizedUser];
    if (!account || account.password !== password) {
        return res.status(401).json({ error: "Invalid username or password credentials." });
    }
    res.json({ success: true });
});

app.get('/api/hub/users', (req, res) => {
    try {
        const users = JSON.parse(fs.readFileSync(hubUsersFilePath, 'utf-8'));
        const sanitizedDirectory = {};
        Object.keys(users).forEach(key => {
            sanitizedDirectory[key] = { displayName: users[key].displayName };
        });
        res.json(sanitizedDirectory);
    } catch(e) { res.status(500).json({ error: "Could not safely pull account data." }); }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`🌐 API Active on port ${PORT}`));

client.login(process.env.TOKEN);