// Vercel function: the live site's cloud storage endpoint. All logic lives in server/cloud.js.
import { handle } from '../server/cloud.js'

export default function handler(req, res) {
  return handle(req, res, process.env)
}
