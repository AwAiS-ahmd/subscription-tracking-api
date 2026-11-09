import { env } from "../config/env.js";
import { Client as WorkflowClient } from "@upstash/workflow";


export const client = new WorkflowClient({
  baseUrl: env.QSTASH_URL,
  token: env.QSTASH_TOKEN,
});
