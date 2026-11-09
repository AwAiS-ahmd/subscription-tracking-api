import "./config/env.js";
import { env } from "./config/env.js"
import app from "./app.js";
import { prisma } from "./lib/prisma.js"

await prisma.$connect();
console.log("Database connected");

const server = app.listen(env.PORT, () => {
  console.log(`Subscription app listening on port ${env.PORT}`);
});

const shutdown = async (signal: string) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log("Database disconnected. Process exited.");
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));