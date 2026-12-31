import process from 'node:process'
import { URL } from 'node:url'
import { Buffer } from 'node:buffer'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
if (!url || new URL(url).protocol !== 'https:' || !key || key.startsWith('sb_secret_')) {
  throw Error('Configure the hosted Supabase URL and public browser key before deploying BriefReady.')
}
if (!key.startsWith('sb_publishable_') &&
    JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role !== 'anon') {
  throw Error('Use a Supabase publishable or legacy anon key only.')
}
