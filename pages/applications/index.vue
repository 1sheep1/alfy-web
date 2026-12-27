<script setup lang="ts">
import type { ApiCaseCategory, ApiCaseListItem, PageResult } from '~/types/api'
import { useApiClient } from '~/composables/useApi'
import { mapCase } from '~/composables/useContentMapper'

await usePageSeo({
  title: '应用与案例',
  description: '奥飞新材建筑节能、工业节能、石油石化等领域的典型应用案例。'
})

const PAGE_SIZE = 9
const route = useRoute()
const router = useRouter()
const { request, resolveMediaUrl } = useApiClient()

const { data: categoryData } = await useApi<ApiCaseCategory[]>(
  'public-case-categories',
  '/public/case-categories'
)
const categories = computed(() => [
  { key: 'all', name: '全部案例' },
  ...(categoryData.value ?? []).map(category => ({ key: category.slug, name: category.name }))
])

const activeScene = computed(() => (typeof route.query.scene === 'string' ? route.query.scene : ''))
const activeCategory = computed(() => {
  const value = typeof route.query.category === 'string' ? route.query.category : 'all'
  return categories.value.some(item => item.key === value) ? value : 'all'
})
const currentPage = computed(() => {
  const parsed = Number(route.query.page)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
})

const { data: caseData } = await useAsyncData<PageResult<ApiCaseListItem> | null>(
  'public-cases-paged',
  () => request<PageResult<ApiCaseListItem>>('/public/cases', {
    query: {
      category: activeCategory.value === 'all' ? undefined : activeCategory.value,
      page: currentPage.value,
      scene: activeScene.value || undefined,
      size: PAGE_SIZE
    }
  }),
  { default: () => null, watch: [activeCategory, activeScene, currentPage] }
)

const totalCases = computed(() => caseData.value?.total ?? 0)
const totalPages = computed(() => Math.max(1, Math.ceil(totalCases.value / PAGE_SIZE)))
const paginatedCases = computed(() => (caseData.value?.records ?? []).map(record => mapCase(record, resolveMediaUrl)))

const paginationItems = computed<(number | string)[]>(() => {
  if (totalPages.value <= 7) {
    return Array.from({ length: totalPages.value }, (_, index) => index + 1)
  }
  const pages = [1, currentPage.value - 1, currentPage.value, currentPage.value + 1, totalPages.value]
    .filter(page => page >= 1 && page <= totalPages.value)
  const uniquePages = [...new Set(pages)].sort((left, right) => left - right)
  return uniquePages.flatMap((page, index) => {
    const previous = uniquePages[index - 1]
    return previous && page - previous > 1 ? [`ellipsis-${previous}`, page] : [page]
  })
})

function buildQuery(category: string, page: number, scene = activeScene.value) {
  const query: Record<string, string> = {}
  if (category !== 'all') query.category = category
  if (scene) query.scene = scene
  if (page > 1) query.page = String(page)
  return query
}

function changeCategory(key: string) {
  void router.push({ query: buildQuery(key, 1, '') })
}

function changePage(page: number) {
  const target = Math.min(Math.max(page, 1), totalPages.value)
  if (target === currentPage.value) return
  void router.push({ query: buildQuery(activeCategory.value, target) })
  nextTick(() => document.querySelector('.case-filter-row')?.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  }))
}
</script>

<template>
  <div class="brief-page applications-page">
    <PageHero
      class="brief-hero applications-hero"
      page-key="applications"
      eyebrow="典型案例"
      title="从行业问题出发"
      highlight="让材料创造价值"
      description="围绕能效、空间、施工与安全等问题，匹配材料、产品和项目应用路径。"
      image="/images/news-3.jpeg"
    />

    <nav class="technology-subnav product-category-nav" aria-label="典型案例分类筛选">
      <div class="container">
        <button
          v-for="category in categories"
          :key="category.key"
          type="button"
          :class="{ active: activeCategory === category.key }"
          :aria-pressed="activeCategory === category.key"
          @click="changeCategory(category.key)"
        >
          {{ category.name }}
        </button>
      </div>
    </nav>

    <section class="brief-section product-catalog-section case-catalog-section">
      <div class="container">
        <header class="brief-section-heading">
          <p class="eyebrow">典型案例</p>
          <h1>用真实项目建立信任</h1>
        </header>

        <div class="product-filter-row case-filter-row">
          <span class="product-result-count" aria-live="polite">
            共 {{ totalCases }} 个案例
            <template v-if="totalPages > 1"> · 第 {{ currentPage }} / {{ totalPages }} 页</template>
          </span>
        </div>

        <TransitionGroup v-if="paginatedCases.length" name="catalog-list" tag="div" class="listing-grid case-catalog-grid">
          <ContentCard
            v-for="item in paginatedCases"
            :key="item.id"
            class="case-catalog-card"
            :to="`/cases/${item.slug}`"
            :image="item.image"
            :tag="item.category"
            :title="item.title"
            :summary="item.summary"
          />
        </TransitionGroup>
        <div v-else class="empty-state">当前分类暂无已发布案例。</div>

        <nav v-if="totalPages > 1" class="product-pagination" aria-label="案例分页">
          <button
            type="button"
            class="pagination-nav"
            :disabled="currentPage <= 1"
            aria-label="上一页"
            @click="changePage(currentPage - 1)"
          >
            ← 上一页
          </button>
          <template v-for="item in paginationItems" :key="item">
            <span v-if="typeof item === 'string'" class="pagination-ellipsis" aria-hidden="true">…</span>
            <button
              v-else
              type="button"
              :class="{ active: currentPage === item }"
              :aria-current="currentPage === item ? 'page' : undefined"
              :aria-label="`第 ${item} 页`"
              @click="changePage(item)"
            >
              {{ item }}
            </button>
          </template>
          <button
            type="button"
            class="pagination-nav"
            :disabled="currentPage >= totalPages"
            aria-label="下一页"
            @click="changePage(currentPage + 1)"
          >
            下一页 →
          </button>
        </nav>
      </div>
    </section>
  </div>
</template>
