import { AttackResultSchema } from "@monkeytype/schemas/attack";
import { describe, expect, it } from "vitest";

import { AttackEngine, toAttackRun } from "../../src/ts/play/attack/engine";

describe("attack run payload", () => {
  it("is accepted after fractional frame times", () => {
    const engine = new AttackEngine();
    engine.start("normal", () => "type");
    for (let frame = 0; frame < 100; frame++) engine.tick(16.6667);

    const run = toAttackRun(engine.getSnapshot());

    expect(AttackResultSchema.safeParse(run).success).toBe(true);
  });
});
