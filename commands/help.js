const { EmbedBuilder } = require("discord.js");
const { LOCALE } = require("../util/Util");
const i18n = require("i18n");

i18n.setLocale(LOCALE);

module.exports = {
  name: "help",
  aliases: ["h"],
  description: i18n.__("help.description"),
  execute(message) {
    let commands = [...message.client.commands.values()];

    let helpEmbed = new EmbedBuilder()
      .setAuthor({
        name: `${message.client.user.username}`,
        iconURL: message.client.user.displayAvatarURL({ extension: "png" })
      })
      .setTitle(i18n.__mf("help.embedTitle", { botname: message.client.user.username }))
      .setThumbnail(message.client.user.displayAvatarURL({ extension: "png" }))
      .setDescription(i18n.__("help.embedDescription"))
      .setColor("Random")
      .setFooter({ text: `Requested by ${message.author.username}` });

    commands.forEach((cmd) => {
      helpEmbed.addFields({
        name: `\`\`\`${message.client.prefix}${cmd.name}\`\`\``,
        value: `${cmd.description} | Aliases: (${cmd.aliases ? `${cmd.aliases}` : ""})`,
        inline: true
      });
    });

    helpEmbed.setTimestamp();

    return message.channel.send({ embeds: [helpEmbed] }).catch(console.error);
  }
};