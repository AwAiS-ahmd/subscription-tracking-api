import { env } from "../config/env.js";
import arcjet, {
  shield,
  detectBot,
  tokenBucket,
  slidingWindow,
} from "@arcjet/node";

export const aj = arcjet({
  key: env.ARCJET_KEY,
  rules: [
    shield({ mode: "LIVE" }),
    detectBot({
      mode: "LIVE",
      allow: ["CATEGORY:SEARCH_ENGINE"],
    }),

    tokenBucket({
      mode: "LIVE",

      refillRate: 10,
      interval: 1,
      capacity: 30,
    }),
    slidingWindow({
      mode: "LIVE",
      interval: "1m",
      max: 5,
    }),
  ],
});
