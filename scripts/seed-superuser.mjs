import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto"
import { promisify } from "node:util"

import env from "@next/env"
import { neon } from "@neondatabase/serverless"

/**
 * Seeds (or updates) a superuser in Neon Auth managed tables.
 *
 * Usage:
 *   SUPERUSER_EMAIL=you@example.com SUPERUSER_PASSWORD='...' pnpm seed:superuser
 *
 * The password is hashed with scrypt using the same parameters as Better Auth
 * (`N=16384, r=16, p=1, dkLen=64`, format `salt:key`), so the normal sign-in
 * form can verify it. Never commit the password or the resulting hash.
 */
const scrypt = promisify(scryptCallback)
const SCRYPT = { N: 16384, r: 16, p: 1, dkLen: 64 }

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex")
  const key = await scrypt(password.normalize("NFKC"), salt, SCRYPT.dkLen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: 128 * SCRYPT.N * SCRYPT.r * 2,
  })
  return `${salt}:${key.toString("hex")}`
}

env.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production")

const email = (process.env.SUPERUSER_EMAIL ?? "").trim().toLowerCase()
const password = process.env.SUPERUSER_PASSWORD ?? ""
const name = (process.env.SUPERUSER_NAME ?? "Alex").trim() || "Alex"

if (!email || !password) {
  console.error("Set SUPERUSER_EMAIL and SUPERUSER_PASSWORD.")
  process.exit(1)
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.")
  process.exit(1)
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.")
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)
const passwordHash = await hashPassword(password)

const existing = await sql`
  select id from neon_auth.user where lower(email) = ${email} limit 1
`

let userId
if (existing.length > 0) {
  userId = existing[0].id
  await sql`
    update neon_auth.user
    set role = 'superuser',
        "emailVerified" = true,
        banned = false,
        "banReason" = null,
        "banExpires" = null,
        "updatedAt" = current_timestamp
    where id = ${userId}
  `
} else {
  userId = randomUUID()
  await sql`
    insert into neon_auth.user (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
    values (${userId}, ${name}, ${email}, true, 'superuser', current_timestamp, current_timestamp)
  `
}

const accounts = await sql`
  select id from neon_auth.account
  where "userId" = ${userId} and "providerId" = 'credential'
  limit 1
`

if (accounts.length > 0) {
  await sql`
    update neon_auth.account
    set password = ${passwordHash}, "updatedAt" = current_timestamp
    where id = ${accounts[0].id}
  `
} else {
  await sql`
    insert into neon_auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
    values (${randomUUID()}, ${userId}, 'credential', ${userId}, ${passwordHash}, current_timestamp, current_timestamp)
  `
}

console.log(`Seeded superuser ${email} (${userId}). Password is stored hashed.`)
