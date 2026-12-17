import { readAiQuota } from "@/lib/ai/quota"
import { getSessionUser } from "@/lib/auth/server"

export const runtime = "nodejs"

export async function GET() {
  const user = await getSessionUser()
  if (!user) {
    return Response.json({ used: 0, limit: 0, authenticated: false })
  }
  const quota = await readAiQuota(user.id)
  return Response.json({ ...quota, authenticated: true })
}
