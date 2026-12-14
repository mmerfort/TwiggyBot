import { CommandInteraction, Guild, SlashCommandBuilder } from 'discord.js'
import { Discord, SimpleCommand, SimpleCommandMessage, Slash } from 'discordx'
import { container, injectable } from 'tsyringe'
import { Config } from '../config/Config.js'
import { ORM } from '../persistence/ORM.js'
import { BestMixu } from '../../prisma/generated/prisma-client-js/index.js'
import { shuffleArray } from '../utils/Helpers.js'

// Decorators run when this file is loaded, before anything can be injected. main.ts loads the config first.
const { command: COMMAND, character: CHARACTER } = container.resolve(Config).tile_game

// discordx only accepts names known at compile time, except from a builder
const slash = (name: string, description: string) => new SlashCommandBuilder().setName(name).setDescription(description)
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1)
const bigLetters = (text: string) => [...text].map((letter) => `:regional_indicator_${letter}:`).join('')

@Discord()
@injectable()
class Mixu {
  private numbers = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
  private bestMixu: BestMixu = {
    id: '1',
    owner: '',
    tiles: '',
    score: 0,
  }

  constructor(
    private client: ORM,
    private config: Config
  ) {}

  private async getBestMixu(): Promise<BestMixu> {
    // If mixu has never been queried from the DB, the owner will be an empty string
    if (this.bestMixu.owner === '') {
      // upsert with an empty update {} can be used as a findOrCreate
      this.bestMixu = await this.client.bestMixu.upsert({
        where: { id: '1' },
        create: {},
        update: {},
      })
    }
    return this.bestMixu
  }

  private async setBestMixu(mixu: BestMixu) {
    this.bestMixu = mixu

    await this.client.bestMixu
      .update({
        where: { id: '1' },
        data: mixu,
      })
      .catch(console.error)
  }

  private score(tiles: number[]): number {
    // Score Miku based on
    // the position the tile should be in finished picture
    // if it is followed by the correct tile
    // if it has the correct under it
    let score = 0
    for (const [i, tile] of tiles.entries()) {
      if (i === tile) {
        score++
      }
      if (
        i % 4 != 3 && // not the last tile in the row
        (tile + 1) % 4 != 0 && // not a row end tile
        i + 1 < tiles.length &&
        tiles[i + 1] - tile === 1
      ) {
        score++
      }
      if (i + 4 < 16 && tiles[i + 4] - tile === 4) {
        score++
      }
    }
    return score
  }

  private stringify(tiles: number[], guild: Guild): string {
    const { tiles: ids } = this.config.tile_game
    // Find emote corresponding to the tile
    return tiles
      .map((t, i) => {
        const emoji = ids
          ? guild.client.emojis.cache.get(ids[t])
          : guild.emojis.cache.find((e) => e.name === `${CHARACTER}${t + 1}`)
        const emote = emoji?.toString() ?? `\`${String(t + 1).padStart(2, '0')}\``
        return i % 4 === 0 ? '\n' + emote : emote
      })
      .join('')
  }

  private isGamesChannel(channel: string): boolean {
    const { games } = this.config.channels
    return !games || channel === games
  }

  private wrongChannelMessage(): string {
    const { games } = this.config.channels
    return `This command can only be used ${games ? `in <#${games}>` : 'on a server'}`
  }

  private async generateMixu(guild: Guild, username: string): Promise<string> {
    const tiles = shuffleArray([...this.numbers])
    const score = this.score(tiles)

    if (score > (await this.getBestMixu()).score) {
      this.setBestMixu({ id: '1', owner: username, tiles: tiles.join(','), score })
    }

    const text = this.stringify(tiles, guild)
    return `${bigLetters(COMMAND)}${text}`
  }

  private async formatBestMixu(guild: Guild): Promise<[string, string] | null> {
    const mixu = await this.getBestMixu()
    const tiles = mixu.tiles.split(',').map((n) => +n)
    if (tiles.length !== 16) {
      return null
    }

    const text = this.stringify(tiles, guild)
    return [`Best ${capitalize(COMMAND)} by ${mixu.owner}`, text]
  }

  @SimpleCommand({ name: COMMAND, directMessage: false })
  async mixuCommand(command: SimpleCommandMessage) {
    if (!command.message.guild || !this.isGamesChannel(command.message.channel.id)) {
      return
    }

    const message = await this.generateMixu(command.message.guild, command.message.author.username)
    const channel = command.message.channel
    if (channel && channel.isSendable()) {
      await channel.send(message)
    }
  }

  @Slash(slash(COMMAND, `${capitalize(CHARACTER)} tile game`))
  async mixuSlashCommand(interaction: CommandInteraction) {
    if (
      !interaction.command?.guild ||
      !interaction.channel?.id ||
      !this.isGamesChannel(interaction.channel.id) ||
      !interaction.command.client.user?.username
    ) {
      await interaction.reply({ content: this.wrongChannelMessage(), ephemeral: true })
      return
    }

    await interaction.deferReply()
    const message = await this.generateMixu(interaction.command.guild, interaction.command.client.user.username)
    await interaction.followUp(message)
  }

  @SimpleCommand({ name: `best${COMMAND}`, directMessage: false })
  async bestMixuSimpleCommand(command: SimpleCommandMessage) {
    if (!command.message.guild || !this.isGamesChannel(command.message.channel.id)) {
      return
    }

    const mixuInfo = await this.formatBestMixu(command.message.guild)
    if (!mixuInfo) {
      return
    }
    const [owner, text] = mixuInfo

    // Sending 2 separate messages to keep the Mixu emotes size big
    const channel = command.message.channel
    if (channel && channel.isSendable()) {
      channel.send(owner)
      channel.send(text)
    }
  }

  @Slash(slash(`best${COMMAND}`, `Show best ${COMMAND}`))
  async bestMixuSlashCommand(interaction: CommandInteraction) {
    if (
      !interaction.command?.guild ||
      !interaction.channel?.id ||
      !this.isGamesChannel(interaction.channel.id) ||
      !interaction.command.client.user?.username
    ) {
      await interaction.reply({ content: this.wrongChannelMessage(), ephemeral: true })
      return
    }

    await interaction.deferReply()
    const mixuInfo = await this.formatBestMixu(interaction.command.guild)
    if (!mixuInfo) {
      await interaction.followUp({ content: 'Unable to get current Mixu right now', ephemeral: true })
      return
    }
    const [owner, text] = mixuInfo

    await interaction.followUp(owner)
    await interaction.followUp(text)
  }

  @SimpleCommand({ name: `${CHARACTER}stare`, directMessage: false })
  mikustareSimple(command: SimpleCommandMessage) {
    if (!command.message.guild || !this.isGamesChannel(command.message.channel.id)) {
      return
    }

    const text = this.stringify(this.numbers, command.message.guild)
    const channel = command.message.channel
    if (channel && channel.isSendable()) {
      channel.send(`${bigLetters(CHARACTER)}${text}`)
    }
  }

  @Slash(slash(`${CHARACTER}stare`, `Output correctly aligned ${capitalize(CHARACTER)} picture`))
  async mikustareSlash(interaction: CommandInteraction) {
    if (!interaction.command?.guild || !interaction.channel?.id || !this.isGamesChannel(interaction.channel.id)) {
      await interaction.reply({ content: this.wrongChannelMessage(), ephemeral: true })
      return
    }

    await interaction.deferReply()
    const text = this.stringify(this.numbers, interaction.command.guild)
    await interaction.followUp(`${bigLetters(CHARACTER)}${text}`)
  }
}
