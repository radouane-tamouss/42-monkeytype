import { z } from "zod";
import { parseWithSchema as parseJsonWithSchema } from "@monkeytype/util/json";

const LimitsSchema = z
  .object({
    maxWpm: z.number().positive(),
    maxRawWpm: z.number().positive(),
    /** key presses needed for each character typed */
    minKeysPerChar: z.number().nonnegative(),
    /** below this many gaps between keys, timings aren't judged */
    minKeysForStats: z.number().int().positive(),
    /** standard deviation relative to the average */
    minSpacingVariation: z.number().nonnegative(),
    minHoldVariation: z.number().nonnegative(),
    fastMinSpacingVariation: z.number().nonnegative(),
    fastMinHoldMs: z.number().nonnegative(),
  })
  .strict();
type Limits = z.infer<typeof LimitsSchema>;

/** Public, so deliberately generous. */
const DEFAULT_LIMITS: Limits = {
  maxWpm: 300,
  maxRawWpm: 400,
  minKeysPerChar: 0.7,
  minKeysForStats: 30,
  minSpacingVariation: 0.1,
  minHoldVariation: 0.05,
  fastMinSpacingVariation: 0.15,
  fastMinHoldMs: 10,
};

/**
 * The defaults, with the private values of the `ANTICHEAT_LIMITS` environment
 * variable (JSON, any subset of them) on top. A value it can't read throws, so
 * a typo doesn't quietly fall back to the public limits.
 */
export function getLimits(): Limits {
  const json = process.env["ANTICHEAT_LIMITS"] ?? "";
  if (json === "") return DEFAULT_LIMITS;
  return {
    ...DEFAULT_LIMITS,
    ...parseJsonWithSchema(json, LimitsSchema.partial()),
  };
}
