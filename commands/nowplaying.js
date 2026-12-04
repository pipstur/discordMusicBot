const createBar = require("string-progressbar");
const { EmbedBuilder } = require("discord.js");

const { LOCALE } = require("../util/Util");
const i18n = require("i18n");

i18n.setLocale(LOCALE);

const fmt = (sec) => new Date(sec * 1000).toISOString().substr(11, 8);

module.exports = {
  name: "np",
  description: i18n.__("nowplaying.description"),
  execute(message) {
    const queue = message.client.queue.get(message.guild.id);
    if (!queue) return message.reply(i18n.__("nowplaying.errorNotQueue")).catch(console.error);

    const song = queue.songs[0];
    const seek = (queue.resource ? queue.resource.playbackDuration : 0) / 1000;
    const left = song.duration - seek;

    let nowPlaying = new EmbedBuilder()
      .setTitle(i18n.__("nowplaying.embedTitle"))
      .setDescription(`${song.title}\n${song.url}`)
      .setColor("#F8AA2A")
      .setAuthor({ name: message.client.user.username });

    if (song.duration > 0) {
      nowPlaying.addFields({
        name: "​",
        value: fmt(seek) + "[" + createBar(song.duration, seek, 20)[0] + "]" + fmt(song.duration)
      });
      nowPlaying.setFooter({ text: i18n.__mf("nowplaying.timeRemaining", { time: fmt(left) }) });
    }

    return message.channel.send({ embeds: [nowPlaying] });
  }
};
