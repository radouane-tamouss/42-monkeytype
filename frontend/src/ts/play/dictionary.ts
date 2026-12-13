import { getLanguage } from "../utils/json-data";

export type Dictionary = {
  /** every word that is accepted */
  all: Set<string>;
  /** everyday words */
  common: string[];
};

/**
 * The English lists are tiers, and the biggest leaves out many everyday words,
 * so they are joined. One at a time: the loader keeps only the latest language.
 */
export async function loadDictionary(): Promise<Dictionary> {
  const common = (await getLanguage("english_1k")).words;
  const more = (await getLanguage("english_10k")).words;
  const rare = (await getLanguage("english_25k")).words;
  return {
    common: common.map((word) => word.toLowerCase()),
    all: new Set(
      [...common, ...more, ...rare].map((word) => word.toLowerCase()),
    ),
  };
}
