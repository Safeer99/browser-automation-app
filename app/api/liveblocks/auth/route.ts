import { auth, currentUser } from "@clerk/nextjs/server"
import { liveblocks } from "@/lib/liveblocks"

export async function POST() {
  const [{ userId, orgId }, user] = await Promise.all([auth(), currentUser()])
  if (!userId || !user) {
    return new Response("Unauthorized", { status: 401 })
  }

  if (!orgId) {
    return new Response("Organization required", { status: 403 })
  }

  const { status, body } = await liveblocks.identifyUser(
    {
      userId,
      groupIds: [orgId],
      organizationId: orgId,
    },
    {
      userInfo: {
        name:
          user.fullName ??
          user.firstName ??
          user.emailAddresses[0]?.emailAddress ??
          "Anonymous",
        avatar: user.imageUrl,
      },
    }
  )

  return new Response(body, { status })
}
