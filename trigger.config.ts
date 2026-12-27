import { defineConfig } from "@trigger.dev/sdk"

export default defineConfig({
  project: "proj_koxrladjyzbxjdyudmyo",
  runtime: "node",
  logLevel: "log",
  maxDuration: 3600,
  retries: {
    enabledInDev: true,
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
      randomize: true,
    },
  },
  dirs: ["features"],
  build: {
    external: ["@browserbasehq/stagehand"],
  },
})
