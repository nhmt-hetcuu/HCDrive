import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { Router } from 'express'
import { prisma } from '../../config/prisma.js'
import { hashToken } from '../../utils/crypto.js'
import { streamProviderFile } from '../files/stream-file.js'
import { limiters } from '../../middleware/rate-limit.js'
import { verifySignedId } from '../../utils/signed-url.js'
import { cachedThumbnailLink, forgetThumbnailLink, rememberThumbnailLink } from '../../utils/thumbnail-cache.js'
import { googlePausedFor, noteGoogleError } from '../../utils/google-backoff.js'
import { getAccountProxyUrl, getUndiciDispatcher } from '../../utils/proxy.js'
import { getAuthedGoogleClient, getGoogleDriveClient } from '../google/google.service.js'
import { getCacheProgress } from '../../services/temp-cache.service.js'

export const publicRouter = Router()

// Link chia sẻ công khai không cần đăng nhập nên giới hạn theo IP.
publicRouter.use(limiters.publicShare)

// Thumbnails for <img> tags, which cannot send the Authorization header: the URL carries a signed,
// expiring token for one file (see thumbnailUrlFor). Google's thumbnail link needs the account's
// token, so the image goes through HCDrive; the link itself is cached for 50 minutes.
publicRouter.get('/thumbnails/:token', async (req, res, next) => {
  try {
    const fileId = verifySignedId('thumbnail', String(req.params.token))
    if (!fileId) return res.status(404).end()
    const size = Math.min(Math.max(Number(req.query.size) || 400, 64), 1600)
    let file = await prisma.file.findFirst({
      where: {
        OR: [{ id: fileId }, { providerFileId: fileId }],
        provider: 'google_drive',
        connectedAccount: { status: 'connected' },
      },
      include: { connectedAccount: true },
    })
    let resolvedAccount = file?.connectedAccount ?? null
    let resolvedProviderFileId = file?.providerFileId ?? fileId
    if (!file) {
      const accounts = await prisma.connectedAccount.findMany({
        where: { provider: 'google_drive', status: 'connected' },
      })
      for (const acc of accounts) {
        try {
          const auth = await getAuthedGoogleClient(acc)
          const meta = await getGoogleDriveClient(auth, getAccountProxyUrl(acc)).files.get({
            fileId,
            fields: 'id, thumbnailLink',
            supportsAllDrives: true,
          })
          if (meta.data.id) {
            rememberThumbnailLink(fileId, meta.data.thumbnailLink ?? null)
            resolvedAccount = acc
            resolvedProviderFileId = meta.data.id
            break
          }
        } catch {
          // try next account
        }
      }
    }
    if (!resolvedAccount) return res.status(404).end()
    const auth = await getAuthedGoogleClient(resolvedAccount)
    // Usually known from the folder listing; asking Drive is the fallback, skipped while rate limited.
    let link = cachedThumbnailLink(resolvedProviderFileId)
    if (!link) {
      if (googlePausedFor(resolvedAccount.id) > 0) return res.status(503).setHeader('Retry-After', '60').end()
      try {
        const meta = await getGoogleDriveClient(auth, getAccountProxyUrl(resolvedAccount)).files.get({ fileId: resolvedProviderFileId, fields: 'thumbnailLink', supportsAllDrives: true })
        link = meta.data.thumbnailLink ?? null
      } catch (error) {
        noteGoogleError(resolvedAccount.id, error)
        throw error
      }
      if (!link) return res.status(404).end()
      rememberThumbnailLink(resolvedProviderFileId, link)
    }
    const url = link.replace(/=s\d+$/, `=s${size}`)
    const headers = Object.fromEntries(Object.entries(await auth.getRequestHeaders()).map(([key, value]) => [key, String(value)]))
    const image = await fetch(url, { headers, dispatcher: getUndiciDispatcher(getAccountProxyUrl(resolvedAccount)) } as RequestInit)
    if (!image.ok || !image.body) {
      forgetThumbnailLink(resolvedProviderFileId)
      return res.status(404).end()
    }
    res.setHeader('Content-Type', image.headers.get('content-type') ?? 'image/jpeg')
    res.setHeader('Cache-Control', 'private, max-age=21600')
    await pipeline(Readable.fromWeb(image.body as never), res).catch(() => {
      if (!res.destroyed) res.destroy()
    })
  } catch (error) {
    return next(error)
  }
})

async function findSharedFile(token: string) {
  const share = await prisma.fileShare.findFirst({
    where: { enabled: true, AND: [{ OR: [{ token }, { tokenHash: hashToken(token) }] }, { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }] },
    include: { file: { include: { connectedAccount: true } } },
  })
  if (!share || share.file.status !== 'active') throw Object.assign(new Error('Shared file not found'), { status: 404, code: 'SHARE_NOT_FOUND' })
  return share.file
}

publicRouter.get('/files/:token', async (req, res, next) => {
  try {
    const file = await findSharedFile(String(req.params.token))
    return res.json({ file: { id: file.id, name: file.name, mimeType: file.mimeType, sizeBytes: file.sizeBytes.toString(), createdAt: file.createdAt } })
  } catch (error) {
    return next(error)
  }
})

publicRouter.get('/files/:token/download', async (req, res, next) => {
  try {
    const file = await findSharedFile(String(req.params.token))
    return streamProviderFile(file, req.headers.range, res, { disposition: 'attachment' })
  } catch (error) {
    return next(error)
  }
})

publicRouter.get('/files/:token/preview', async (req, res, next) => {
  try {
    const file = await findSharedFile(String(req.params.token))
    return streamProviderFile(file, req.headers.range, res, { disposition: 'inline' })
  } catch (error) {
    return next(error)
  }
})

publicRouter.get('/files/:token/cache-progress', async (req, res, next) => {
  try {
    const file = await findSharedFile(String(req.params.token))
    return res.json(getCacheProgress(file.providerFileId || file.id))
  } catch (error) {
    return next(error)
  }
})
