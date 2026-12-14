import { parse } from 'smol-toml'
import { z } from 'zod'

const id = z.string('must be a Discord ID in quotes').regex(/^\d{17,20}$/, 'must be a Discord ID (17 to 20 digits)')
const name = z.string().regex(/^[a-z]{1,20}$/, 'must be 1 to 20 lowercase letters')
const seconds = (defaultValue: number) =>
  z
    .number()
    .nonnegative()
    .default(defaultValue)
    .transform((value) => value * 1000)

// Every setting is optional and documented in config.example.toml. Unknown keys are rejected to catch typos.
const schema = z.strictObject({
  channels: z.strictObject({ main: id.optional(), games: id.optional() }).prefault({}),
  roles: z
    .strictObject({
      moderators: z.array(id).default([]),
      color_access: z.array(id).default([]),
      streaming: id.optional(),
      embed: id.optional(),
    })
    .prefault({}),
  users: z
    .strictObject({
      moderators: z.array(id).default([]),
      bananasaurus: id.optional(),
      blob: id.optional(),
      moon_punisher: id.optional(),
    })
    .prefault({}),
  emojis: z
    .strictObject({
      covet: id.optional(),
      shun: id.optional(),
    })
    .prefault({}),
  tile_game: z
    .strictObject({
      command: name.default('mixu'),
      character: name.default('miku'),
      tiles: z.array(id).length(16, 'must list exactly 16 emojis').optional(),
    })
    .prefault({}),
  // Seconds in the file, milliseconds in the code
  cooldowns: z
    .strictObject({ duel_loss: seconds(600), rpg_loss: seconds(600), random_color: seconds(3600) })
    .prefault({}),
})

export type ConfigValues = z.output<typeof schema>

export function parseConfig(toml: string): ConfigValues {
  const result = schema.safeParse(parse(toml))
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`)
  }
  return result.data
}
