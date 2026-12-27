import type { ApiEnvelope } from '~/composables/useApi'
import type { ApiRedirectResolve } from '~/types/seo'

const SKIP_PREFIXES = ['/_nuxt/', '/api/', '/images/', '/favicon', '/robots.txt', '/sitemap.xml']
const STATIC_FILE_PATTERN = /\.[a-z0-9]{2,8}$/i
const REDIRECT_CACHE_TTL_MS = 60_000
const REDIRECT_CACHE_MAX_ENTRIES = 5_000
const REDIRECT_TIMEOUT_MS = 500

const redirectCache = new Map<string, { data: ApiRedirectResolve | null; expiresAt: number }>()

export default defineEventHandler(async (event) => {
  const requestUrl = getRequestURL(event)
  if (SKIP_PREFIXES.some(prefix => requestUrl.pathname.startsWith(prefix))
    || STATIC_FILE_PATTERN.test(requestUrl.pathname)) return

  const cacheKey = `${requestUrl.host}\n${requestUrl.pathname}\n${requestUrl.search}`
  const now = Date.now()
  const cached = redirectCache.get(cacheKey)
  if (cached && cached.expiresAt > now) {
    if (cached.data?.targetUrl) {
      return sendRedirect(event, cached.data.targetUrl, cached.data.statusCode)
    }
    return
  }

  const config = useRuntimeConfig(event)
  const baseURL = String(config.apiInternalBase || config.public.apiBase)
  try {
    const response = await $fetch<ApiEnvelope<ApiRedirectResolve | null>>('/public/redirects/resolve', {
      baseURL,
      timeout: REDIRECT_TIMEOUT_MS,
      query: {
        host: requestUrl.host,
        path: requestUrl.pathname,
        query: requestUrl.search.slice(1)
      }
    })
    const resolved = response.code === 0 ? response.data : null
    if (redirectCache.size >= REDIRECT_CACHE_MAX_ENTRIES) {
      redirectCache.clear()
    }
    redirectCache.set(cacheKey, {
      data: resolved,
      expiresAt: now + REDIRECT_CACHE_TTL_MS
    })
    if (resolved?.targetUrl) {
      return sendRedirect(event, resolved.targetUrl, resolved.statusCode)
    }
  } catch {
    // SEO 配置服务短暂不可用或超时时继续渲染原请求，不能拖垮官网首字节时间。
  }
})
