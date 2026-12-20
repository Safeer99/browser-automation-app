import { Liveblocks } from "@liveblocks/node"

const secret = process.env.LIVEBLOCKS_SECRET_KEY

if (!secret) {
  throw new Error("LIVEBLOCKS_SECRET_KEY is not set in environment variables")
}

export const liveblocks = new Liveblocks({ secret })
