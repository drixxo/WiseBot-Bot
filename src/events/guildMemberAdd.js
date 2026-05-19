const joins = new Map();

module.exports = async (client, member) => {
  const now = Date.now();
  const id = member.guild.id;

  if (!joins.has(id)) joins.set(id, []);
  joins.get(id).push(now);

  const recent = joins.get(id).filter(t => now - t < 8000);
  joins.set(id, recent);

  // anti raid
  if (recent.length >= 6) {
    console.log(`RAID detected in ${member.guild.name}`);

    member.guild.channels.cache.forEach(ch => {
      ch.permissionOverwrites.edit(member.guild.roles.everyone, {
        SendMessages: false
      }).catch(() => {});
    });
  }

  // autorole
  const role = member.guild.roles.cache.find(r => r.name === "Member");
  if (role) member.roles.add(role).catch(() => {});
};