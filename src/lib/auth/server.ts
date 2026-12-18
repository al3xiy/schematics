import { createNeonAuth } from "@neon/auth/next/server"

const baseUrl = process.env.NEON_AUTH_BASE_URL ?? process.env.AUTH_URL
const secret = process.env.NEON_AUTH_COOKIE_SECRET

if (!baseUrl) {
  throw new Error("NEON_AUTH_BASE_URL (or AUTH_URL) is not set.")
}

if (!secret || secret.length < 32) {
  throw new Error(
    "NEON_AUTH_COOKIE_SECRET is not set or is shorter than 32 characters. Generate one with: openssl rand -base64 32",
  )
}

export const auth = createNeonAuth({
  baseUrl,
  cookies: {
    secret,
  },
  logLevel: process.env.NODE_ENV === "production" ? "warn" : "silent",
})

export interface SessionUser {
  id: string
  name: string
  email: string
  image?: string | null
  role?: string | null
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const { data } = await auth.getSession()
  if (!data?.user) return null
  const role = (data.user as { role?: string | null }).role ?? null
  return {
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    image: data.user.image,
    role,
  }
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user
}
