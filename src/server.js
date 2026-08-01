require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");

const app = express();
const port = Number(process.env.PORT || 3000);
const cacheTtlMs = Number(process.env.LOOKUP_CACHE_TTL_SECONDS || 3600) * 1000;
const cache = new Map();

const pool = new Pool({
  host: process.env.PGHOST || "aws-1-ap-south-1.pooler.supabase.com",
  port: Number(process.env.PGPORT || 6543),
  database: process.env.PGDATABASE || "postgres",
  user: process.env.PGUSER || "postgres.ofqhwumptcehlzialsjg",
  password: process.env.PGPASSWORD,
  ssl: (process.env.PGSSLMODE || "require") === "disable"
    ? false
    : { rejectUnauthorized: false },
  max: Number(process.env.PGPOOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "lookupdata" });
});

function mapLookupRows(rows) {
  return rows.map((row) => ({
    number: row.number,
    description: row.description
  }));
}

function mapProductRows(rows) {
  return rows.map((row) => ({
    productid: row.productid,
    name: row.name,
    size: row.size
  }));
}

async function getCachedLookup(cacheKey, query, forceRefresh = false) {
  const cached = cache.get(cacheKey);
  const now = Date.now();

  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.value;
  }

  const { rows } = await pool.query(query);
  const value = mapLookupRows(rows);

  cache.set(cacheKey, {
    value,
    expiresAt: now + cacheTtlMs
  });

  return value;
}

async function getCachedRows(cacheKey, query, mapRows, forceRefresh = false) {
  const cached = cache.get(cacheKey);
  const now = Date.now();

  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.value;
  }

  const { rows } = await pool.query(query);
  const value = mapRows(rows);

  cache.set(cacheKey, {
    value,
    expiresAt: now + cacheTtlMs
  });

  return value;
}

app.get("/lookup/businesstype", async (req, res, next) => {
  try {
    const data = await getCachedLookup(
      "businesstype",
      'SELECT "number", "description" FROM core.businesstype ORDER BY "number"',
      req.query.refresh === "true"
    );

    res.json(data);
  } catch (error) {
    next(error);
  }
});

app.get("/lookup/businessregion", async (req, res, next) => {
  try {
    const data = await getCachedLookup(
      "businessregion",
      'SELECT type AS "number", region AS "description" FROM core.businessregion ORDER BY type',
      req.query.refresh === "true"
    );

    res.json(data);
  } catch (error) {
    next(error);
  }
});

app.get("/lookup/getproducts", async (req, res, next) => {
  try {
    const data = await getCachedRows(
      "products",
      "SELECT productid, name, size FROM core.fishmaster WHERE active = true ORDER BY productid",
      mapProductRows,
      req.query.refresh === "true"
    );

    res.json(data);
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: "Failed to fetch lookup data"
  });
});

function start() {
  const server = app.listen(port, () => {
    console.log(`lookupdata service listening on port ${port}`);
  });

  function shutdown() {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return server;
}

if (require.main === module) {
  start();
}

module.exports = { app, pool, start };
