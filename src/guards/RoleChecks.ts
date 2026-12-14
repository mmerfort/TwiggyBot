import { ArgsOf, GuardFunction, SimpleCommandMessage } from 'discordx'
import { APIInteractionGuildMember } from 'discord-api-types/v10'
import {
  ButtonInteraction,
  CommandInteraction,
  ContextMenuCommandInteraction,
  GuildMember,
  Message,
  MessageReaction,
  StringSelectMenuInteraction,
  VoiceState,
} from 'discord.js'
import { container } from 'tsyringe'
import { Config } from '../config/Config.js'

// From https://discord-ts.js.org/docs/decorators/general/guard/#guard-datas
export const NotBot: GuardFunction<
  | ArgsOf<'messageCreate' | 'messageReactionAdd' | 'voiceStateUpdate'>
  | CommandInteraction
  | ContextMenuCommandInteraction
  | StringSelectMenuInteraction
  | ButtonInteraction
  | SimpleCommandMessage
> = async (arg, _, next) => {
  const argObj = arg instanceof Array ? arg[0] : arg
  const user =
    argObj instanceof CommandInteraction
      ? argObj.user
      : argObj instanceof MessageReaction
        ? argObj.message.author
        : argObj instanceof VoiceState
          ? argObj.member?.user
          : argObj instanceof Message
            ? argObj.author
            : argObj instanceof SimpleCommandMessage
              ? argObj.message.author
              : argObj instanceof CommandInteraction ||
                  argObj instanceof ContextMenuCommandInteraction ||
                  argObj instanceof StringSelectMenuInteraction ||
                  argObj instanceof ButtonInteraction
                ? argObj.member?.user
                : argObj?.message?.author
  if (!user?.bot) {
    await next()
  }
}

export const IsSuperUser: GuardFunction<
  | ArgsOf<'messageCreate' | 'messageReactionAdd' | 'voiceStateUpdate'>
  | CommandInteraction
  | ContextMenuCommandInteraction
  | StringSelectMenuInteraction
  | ButtonInteraction
  | SimpleCommandMessage
> = async (arg, _, next) => {
  const argObj = arg instanceof Array ? arg[0] : arg
  const member =
    argObj instanceof CommandInteraction
      ? argObj.member
      : argObj instanceof MessageReaction
        ? argObj.message.member
        : argObj instanceof VoiceState
          ? argObj.member
          : argObj instanceof Message
            ? argObj.member
            : argObj instanceof SimpleCommandMessage
              ? argObj.message.member
              : argObj instanceof CommandInteraction ||
                  argObj instanceof ContextMenuCommandInteraction ||
                  argObj instanceof StringSelectMenuInteraction ||
                  argObj instanceof ButtonInteraction
                ? argObj.member
                : argObj?.message?.member
  if (memberIsSU(member)) {
    await next()
  } else if (argObj instanceof CommandInteraction) {
    await argObj.reply({ content: 'You need to be a moderator to use this command.', ephemeral: true })
  }
}

export function memberIsSU(member?: GuildMember | APIInteractionGuildMember | null): boolean {
  if (!member) {
    return false
  }
  // Guards and helpers are plain functions, so there is no constructor to inject this into
  const { roles, users } = container.resolve(Config)
  const memberRoles = member instanceof GuildMember ? [...member.roles.cache.keys()] : member.roles
  return users.moderators.includes(member.user.id) || memberRoles.some((id) => roles.moderators.includes(id))
}
