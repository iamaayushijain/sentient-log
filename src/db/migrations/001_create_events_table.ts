import "dotenv/config";
import { createClient } from "@clickhouse/client";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
    event_id     UUID,
    timestamp    DateTime64(3, 'UTC'),
    event_type   LowCardinality(String),
    url          String,
    latency_ms   Float32,
    user_agent   String,
    metadata     JSON
)
ENGINE = MergeTree
ORDER BY (timestamp, event_type)
PARTITION BY toYYYYMM(timestamp)
TTL toDateTime(timestamp) + INTERVAL 90 DAY
SETTINGS index_granularity = 8192
`;

async function migrate(): Promise<void> {
  const client = createClient({
    url: process.env.CLICKHOUSE_URL ?? "http://localhost:8123",
    username: process.env.CLICKHOUSE_USER ?? "default",
    password: process.env.CLICKHOUSE_PASSWORD ?? "",
  });

  try {
    await client.command({
      query: `CREATE DATABASE IF NOT EXISTS ${process.env.CLICKHOUSE_DATABASE ?? "sentient_log"}`,
    });
    console.log("[migrate] database ensured");

    await client.command({
      query: `USE ${process.env.CLICKHOUSE_DATABASE ?? "sentient_log"}`,
    });

    await client.command({ query: SCHEMA });
    console.log("[migrate] events table created");
  } finally {
    await client.close();
  }
}

migrate().catch((err) => {
  console.error("[migrate] failed:", err);
  process.exit(1);
});
