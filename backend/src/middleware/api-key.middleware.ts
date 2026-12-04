import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../config/prisma.js'
import { hashToken } from '../utils/crypto.js'
import { verifyAccessToken } from '../utils/jwt.js'
import { extractAuthToken } from './auth.middleware.js'

export type ApiKeyRequest = Request & {
  user?: { id: string; sessionId: string }
  apiKey?: { id: string; scopes: string[] }
}

function normalizeScopes(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function requireApiKey(scope?: string) {
  return async (req: ApiKeyRequest, res: Response, next: NextFunction) => {
    try {
      const rawKey = extractAuthToken(req)
      if (!rawKey) return res.status(401).json({ code: 'API_KEY_REQUIRED', message: 'API key or Bearer token required.' })

      if (rawKey.startsWith('9d_')) {
        const apiKey = await prisma.apiKey.findUnique({ where: { keyHash: hashToken(rawKey) }, include: { user: { select: { status: true } } } })
        if (!apiKey || apiKey.user.status !== 'active' || apiKey.status !== 'active' || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt <= new Date())) {
          return res.status(401).json({ code: 'API_KEY_INVALID', message: 'Invalid or expired API key.' })
        }
        const scopes = normalizeScopes(apiKey.scopes)
        if (scope && !scopes.includes(scope)) {
          return res.status(403).json({ code: 'API_KEY_FORBIDDEN', message: 'API key does not have required scope.' })
        }
        req.user = { id: apiKey.userId, sessionId: `api-key:${apiKey.id}` }
        req.apiKey = { id: apiKey.id, scopes }
        await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined)
        return next()
      }

      // Allow JWT session fallback
      try {
        const payload = verifyAccessToken(rawKey)
        const session = await prisma.userSession.findUnique({ where: { id: payload.sid }, include: { user: { select: { status: true } } } })
        if (session && session.userId === payload.sub && session.user.status === 'active' && !session.revokedAt && session.expiresAt >= new Date()) {
          req.user = { id: payload.sub, sessionId: payload.sid }
          req.apiKey = { id: 'jwt-session', scopes: scope ? [scope] : [] }
          return next()
        }
      } catch {}

      return res.status(401).json({ code: 'API_KEY_INVALID', message: 'Invalid token or API key.' })
    } catch {
      return res.status(401).json({ code: 'API_KEY_INVALID', message: 'Invalid API key.' })
    }
  }
}
