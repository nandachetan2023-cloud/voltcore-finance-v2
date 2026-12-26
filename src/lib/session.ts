/**
 * Login sessions. The browser holds one signed token per kind of login; who the
 * user is, their role, modules and tenant are looked up from it on every request
 * (src/proxy.ts), never read from what the browser sends.
 *
 * SESSION_SECRET signs the tokens. There is no fallback: without it nobody can
 * sign in, which is safer than signing with a value someone could guess.
 */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'

export const SESSION_COOKIE = 'erp_sid'
export const SUPERADMIN_COOKIE = 'erp_superadmin_auth'
/** Readable by the page: only says "a session was started", so the page knows to show the login screen when it is gone. */
export const SIGNED_IN_MARKER = 'erp_signed_in'
/** Lasts a working day; the browser also drops the cookie when it closes. */
const MAX_AGE_SECONDS = 60 * 60 * 24

/**
 * Cookies the API routes read for the caller's identity. Only src/proxy.ts may
 * set them, on the request it forwards; copies sent by a browser are discarded.
 */
export const IDENTITY_COOKIES = ['erp_user_email', 'erp_user_role', 'erp_tenant_id', 'erp_tenant_db', 'erp_allowed_modules', 'erp_employee_id'] as const

type Kind = 'tenant' | 'superadmin'
interface Token { kind: Kind; id: string; pw: string; exp: number }

export class SessionConfigError extends Error {
  constructor() { super('SESSION_SECRET is missing or shorter than 32 characters') }
}

function secret(): string {
  const value = process.env.SESSION_SECRET ?? ''
  if (value.length < 32) throw new SessionConfigError()
  return value
}

const hmac = (purpose: string, text: string) => createHmac('sha256', secret()).update(`${purpose}:${text}`).digest('base64url')

/** Changes when the password does, so a password reset ends every open session. */
export const passwordMark = (passwordHash: string) => hmac('password', passwordHash).slice(0, 22)

export function createToken(kind: Kind, id: string, passwordHash: string): string {
  const token: Token = { kind, id, pw: passwordMark(passwordHash), exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS }
  const body = Buffer.from(JSON.stringify(token)).toString('base64url')
  return `${body}.${hmac('session', body)}`
}

/** The token's contents when it is genuine, unexpired and of this kind. */
export function readToken(kind: Kind, value: string | undefined): Token | null {
  const [body, signature, extra] = (value ?? '').split('.')
  if (!body || !signature || extra !== undefined) return null
  const expected = Buffer.from(hmac('session', body))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const token = JSON.parse(Buffer.from(body, 'base64url').toString()) as Token
    return token.kind === kind && token.exp > Date.now() / 1000 ? token : null
  } catch { return null }
}

const sealKey = () => createHash('sha256').update(`seal:${secret()}`).digest()

/** Encrypts the tenant database URL for the forwarded request, so a value from anywhere else cannot open a database. */
export function seal(text: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', sealKey(), iv)
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url')
}

export function unseal(value: string): string {
  const raw = Buffer.from(value, 'base64url')
  const decipher = createDecipheriv('aes-256-gcm', sealKey(), raw.subarray(0, 12), { authTagLength: 16 })
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}

/** HTTPS-only cookies wherever the site is served over HTTPS (Caddy says so in x-forwarded-proto). */
const isHttps = (request: NextRequest) =>
  (request.headers.get('x-forwarded-proto')?.split(',')[0].trim() ?? request.nextUrl.protocol.replace(':', '')) === 'https'

export function startSession(request: NextRequest, response: NextResponse, id: string, passwordHash: string) {
  const base = { sameSite: 'lax' as const, path: '/', secure: isHttps(request) } // no maxAge: gone when the browser closes
  response.cookies.set(SESSION_COOKIE, createToken('tenant', id, passwordHash), { ...base, httpOnly: true })
  response.cookies.set(SIGNED_IN_MARKER, '1', base)
  clearIdentityCookies(response)
}

export function startSuperadminSession(request: NextRequest, response: NextResponse, id: string, passwordHash: string) {
  response.cookies.set(SUPERADMIN_COOKIE, createToken('superadmin', id, passwordHash), {
    httpOnly: true, sameSite: 'lax', path: '/', secure: isHttps(request), maxAge: MAX_AGE_SECONDS,
  })
}

export function endSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
  response.cookies.set(SIGNED_IN_MARKER, '', { sameSite: 'lax', path: '/', maxAge: 0 })
  clearIdentityCookies(response)
}

/** Removes what older versions left in browsers, which included the database URL and its password. */
export function clearIdentityCookies(response: NextResponse) {
  for (const name of [...IDENTITY_COOKIES, 'erp_session']) response.cookies.set(name, '', { sameSite: 'lax', path: '/', maxAge: 0 })
}
