import 'reflect-metadata'
import { tsyringeDependencyRegistryEngine } from '@discordx/di'
import { dirname, importx } from '@discordx/importer'
import { GatewayIntentBits, IntentsBitField } from 'discord.js'
import { Client, DIService } from 'discordx'
import { container } from 'tsyringe'

import type { Interaction, Message } from 'discord.js'
import { Config } from './config/Config.js'
import { NotBot } from './guards/RoleChecks.js'
import { NoWhitespace } from './guards/NoWhitespace.js'
import { isPromise } from 'util/types'

import { CronJob } from 'cron'
import { clearOrphanedRoles } from './standalones/clearOrphanedRoles.js'
import { decayElo } from './standalones/eloDecay.js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(BigInt.prototype as any).toJSON = function () {
  return this.toString()
}

export const bot = new Client({
  simpleCommand: {
    prefix: '>',
  },
  intents: [
    IntentsBitField.Flags.Guilds,
    IntentsBitField.Flags.GuildMembers,
    IntentsBitField.Flags.GuildMessages,
    IntentsBitField.Flags.GuildMessageReactions,
    IntentsBitField.Flags.GuildVoiceStates,
    IntentsBitField.Flags.DirectMessages,
    IntentsBitField.Flags.GuildPresences,
    GatewayIntentBits.MessageContent,

    // todo: These are currently not needed but if shit breaks and you don't know why try uncommenting this first
    // GatewayIntentBits.GuildMembers,
    // GatewayIntentBits.GuildPresences,
  ],
  // If you only want to use global commands only, comment this line
  botGuilds: [(client) => client.guilds.cache.map((guild) => guild.id)],
  guards: [NotBot, NoWhitespace],
})

bot.once('ready', async () => {
  // make sure all guilds are in cache
  await bot.guilds.fetch()

  // init all application commands
  // TODO: figure out if we needed the guild and global options and what they did
  await bot.initApplicationCommands()

  // To clear all guild commands, uncomment this line,
  // This is useful when moving from guild commands to global commands
  // It must only be executed once
  //
  //  await bot.clearApplicationCommands(
  //    ...client.guilds.cache.map((g) => g.id)
  //  );

  warnAboutUnknownIds()

  console.log('Bot started')

  // Auto starting cron job to clear orphaned roles at midnight, bot time
  new CronJob(
    '00 00 00 * * *',
    () => {
      bot.guilds.cache.forEach((guild) => {
        clearOrphanedRoles(guild)
      })
    },
    null,
    true
  )

  // Elo Decay cron job
  new CronJob(
    '00 15 02 * * *',
    () => {
      decayElo()
    },
    null,
    true
  )
})

bot.on('error', (error) => {
  console.error('[Discord JS] An unexpected error occurred', error)
})

// Handle any errors not caught by us or the discord-js framework
process.on('unhandledRejection', (error) => {
  console.error('[Process] An unhandled rejection occurred', error)
})

bot.on('interactionCreate', (interaction: Interaction) => {
  try {
    const i = bot.executeInteraction(interaction)
    if (isPromise(i)) {
      i.catch((error) => {
        console.error(`[Interaction] An unhandled rejection occurred (${interaction.toString()})`, error)
      })
    }
  } catch (error) {
    console.error(`[Interaction] An unexpected error occurred (${interaction.toString()})`, error)
  }
})

bot.on('messageCreate', (message: Message) => {
  try {
    bot.executeCommand(message).catch((error) => {
      console.error(`[Simple] An unhandled rejection occurred (${message.toString()})`, error)
    })
  } catch (error) {
    console.error(`[Simple] An unexpected error occurred (${message.toString()})`, error)
  }
})

// A wrong ID silently disables a feature, so point it out
function warnAboutUnknownIds() {
  const { channels, roles, emojis, tile_game } = container.resolve(Config)
  const unknownIds = (section: Record<string, string | string[] | undefined>, exists: (id: string) => boolean) =>
    Object.entries(section).flatMap(([name, ids]) =>
      [ids ?? []]
        .flat()
        .filter((id) => !exists(id))
        .map((id) => [name, id])
    )

  const unknown = [
    ...unknownIds(channels, (id) => bot.channels.cache.has(id)),
    ...unknownIds(roles, (id) => bot.guilds.cache.some((guild) => guild.roles.cache.has(id))),
    ...unknownIds({ ...emojis, tiles: tile_game.tiles }, (id) => bot.emojis.cache.has(id)),
  ]
  for (const [name, id] of unknown) {
    console.warn(`Configuration: ${name} ${id} does not exist on any server the bot is in, or the bot cannot see it`)
  }
}

async function run() {
  try {
    container.resolve(Config)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }

  DIService.engine = tsyringeDependencyRegistryEngine.setInjector(container)

  await importx(`${dirname(import.meta.url)}/{events,commands,persistence}/**/*.{ts,js}`)
  bot.login(process.env.DISCORD_TOKEN ?? '') // provide your bot token
}

run()
