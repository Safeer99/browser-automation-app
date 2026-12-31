import { auth } from "@clerk/nextjs/server"
import Browserbase from "@browserbasehq/sdk"
import type { NextRequest } from "next/server"

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { userId, orgId, has } = await auth()
  if (!userId) {
    return new Response("Unauthorized", { status: 401 })
  }
  if (!orgId) {
    return new Response("Organization required", { status: 403 })
  }
  if (!has({ plan: "pro" })) {
    return new Response("Pro plan required", { status: 403 })
  }

  const apiKey = process.env.BROWSERBASE_API_KEY
  if (!apiKey) {
    return new Response("Browserbase API key is not configured", { status: 500 })
  }

  const { sessionId } = await params
  const bb = new Browserbase({ apiKey })

  try {
    const { data: meta, response: metaRes } = await bb.sessions.replays
      .retrieve(sessionId)
      .withResponse()

    if (metaRes.status === 202 || !meta?.pages?.length) {
      return new Response(null, {
        status: 202,
        headers: { "Cache-Control": "no-store" },
      })
    }

    const firstPage = meta.pages[0]
    const playlistRes = await bb.sessions.replays.retrievePage(
      sessionId,
      firstPage.pageId
    )

    if (playlistRes.status === 202 || !playlistRes.ok) {
      return new Response(null, {
        status: playlistRes.status,
        headers: { "Cache-Control": "no-store" },
      })
    }

    const m3u8 = await playlistRes.text()
    return new Response(m3u8, {
      status: 200,
      headers: {
        "Content-Type":
          playlistRes.headers.get("content-type") ??
          "application/vnd.apple.mpegurl",
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    if (error instanceof Browserbase.APIError) {
      return new Response(error.message, {
        status: error.status ?? 502,
        headers: { "Cache-Control": "no-store" },
      })
    }
    throw error
  }
}
