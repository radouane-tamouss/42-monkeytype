import { getLanguage } from "../../utils/json-data";

export async function pickRaceWords(count: number): Promise<string[]> {
  const language = await getLanguage("english");
  const pool = language.words.filter((word) => /^[a-z]+$/.test(word));
  return Array.from(
    { length: count },
    () => pool[Math.floor(Math.random() * pool.length)] ?? "race",
  );
}
