import { describe, it, expect } from "vitest";
import * as Configurations from "../../src/init/configuration";

import { Configuration } from "@monkeytype/schemas/configuration";
const mergeConfigurations = Configurations.__testing.mergeConfigurations;

describe("configurations", () => {
  describe("mergeConfigurations", () => {
    it("should merge configurations correctly", () => {
      //GIVEN
      const baseConfig: Configuration = {
        maintenance: false,
        dailyLeaderboards: { validModeRules: [] },
        leaderboards: { minTimeTyping: 0 },
        connections: { enabled: true, maxPerUser: 100 },
        dev: {
          responseSlowdownMs: 5,
        },
        quotes: {
          reporting: {
            enabled: false,
            maxReports: 5,
          },
          submissionEnabled: true,
        },
      } as any;
      const liveConfig: Partial<Configuration> = {
        maintenance: true,
        dailyLeaderboards: {
          validModeRules: [
            { language: "english", mode: "time", mode2: "(15|60)" },
            { language: "spanish", mode: "time", mode2: "(15|60)" },
          ],
        } as Configuration["dailyLeaderboards"],
        leaderboards: {
          minTimeTyping: 30 * 60,
        } as Configuration["leaderboards"],
        // saved as off by an earlier deployment
        connections: { enabled: false, maxPerUser: 100 },
        quotes: {
          reporting: {
            enabled: true,
          } as any,
          maxFavorites: 10,
        } as any,
      };

      //WHEN
      mergeConfigurations(baseConfig, liveConfig);

      //THEN
      expect(baseConfig).toEqual({
        maintenance: true,
        dailyLeaderboards: {
          validModeRules: [
            { language: "english", mode: "time", mode2: "(15|30|60|120)" },
            { language: "spanish", mode: "time", mode2: "(15|60)" },
          ],
        },
        leaderboards: { minTimeTyping: 0 },
        connections: { enabled: true, maxPerUser: 100 },
        dev: {
          responseSlowdownMs: 5,
        },
        quotes: {
          reporting: {
            enabled: true,
            maxReports: 5,
          },
          submissionEnabled: true,
        },
      } as any);
    });
  });
});
