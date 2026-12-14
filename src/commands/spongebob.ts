import { ApplicationCommandOptionType, CommandInteraction } from 'discord.js'
import {
  Discord,
  SimpleCommand,
  SimpleCommandMessage,
  SimpleCommandOption,
  SimpleCommandOptionType,
  Slash,
  SlashOption,
} from 'discordx'
import { injectable } from 'tsyringe'
import { Config } from '../config/Config.js'
import { spongeCase } from 'sponge-case'

@Discord()
@injectable()
class Spongebob {
  constructor(private config: Config) {}

  @SimpleCommand({ name: 'sb', description: 'Spongebobify text', argSplitter: '\n' })
  async simple(
    @SimpleCommandOption({ name: 'text', type: SimpleCommandOptionType.String }) text: string | undefined,
    command: SimpleCommandMessage
  ) {
    const { games } = this.config.channels
    if (!text) {
      await command.message.reply({
        content: `Usage: >sb <text>${games ? ` (More than 200 characters only in <#${games}>)` : ''}`,
        allowedMentions: { repliedUser: false },
      })
      return
    }
    if (text.length > 200 && games && command.message.channel.id !== games) {
      await command.message.reply({
        content: `Messages longer than 200 characters are only allowed in <#${games}>.`,
        allowedMentions: { repliedUser: false },
      })
      return
    }
    await command.message.reply({ content: spongeCase(text), allowedMentions: { repliedUser: false } })
  }

  @Slash({ name: 'sb', description: 'Spongebobify text' })
  async slash(
    @SlashOption({
      name: 'text',
      description: 'THe texT to sPongebOBifY.',
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    message: string,
    interaction: CommandInteraction
  ) {
    const { games } = this.config.channels
    if (message.length > 200 && games && interaction.channelId !== games) {
      await interaction.reply({
        content: `Messages longer than 200 characters are only allowed in <#${games}>.`,
        ephemeral: true,
      })
      return
    }
    await interaction.reply(spongeCase(message))
  }
}
