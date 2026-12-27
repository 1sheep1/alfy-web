<script setup lang="ts">
import type { ApiArticleCategory, ApiArticleListItem, PageResult } from '~/types/api'
import { useApiClient } from '~/composables/useApi'
import { mapArticle } from '~/composables/useContentMapper'

await usePageSeo({
  title: '新闻资讯',
  description: '奥飞新材公司新闻、行业新闻与技术动态。'
})

const NEWS_PAGE_SIZE = 5
const route = useRoute()
const router = useRouter()
const { request, resolveMediaUrl } = useApiClient()

const { data: categoryData } = await useApi<ApiArticleCategory[]>(
  'public-article-categories',
  '/public/article-categories'
)
const categories = computed(() => [
  { code: 'all', name: '全部' },
  ...(categoryData.value ?? []).flatMap(item => [item, ...(item.children ?? [])]).map(item => ({ code: item.code, name: item.name }))
])

const activeCategory = computed(() => {
  const value = typeof route.query.category === 'string' ? route.query.category : 'all'
  return categories.value.some(item => item.code === value) ? value : 'all'
})
const newsPage = computed(() => {
  const parsed = Number(route.query.page)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
})

const { data: articleData } = await useAsyncData<PageResult<ApiArticleListItem> | null>(
  'public-articles-paged',
  () => request<PageResult<ApiArticleListItem>>('/public/articles', {
    query: {
      category: activeCategory.value === 'all' ? undefined : activeCategory.value,
      page: newsPage.value,
      size: NEWS_PAGE_SIZE
    }
  }),
  { default: () => null, watch: [activeCategory, newsPage] }
)

const totalArticles = computed(() => articleData.value?.total ?? 0)
const newsPageCount = computed(() => Math.max(1, Math.ceil(totalArticles.value / NEWS_PAGE_SIZE)))
const visibleArticles = computed(() => {
  return (articleData.value?.records ?? [])
    .map(item => mapArticle(item, resolveMediaUrl))
    .map((article) => {
      const [year = '', month = '', day = ''] = article.date.split('-')
      return {
        ...article,
        summary: article.summary.trim(),
        dateDay: day || '--',
        dateYearMonth: year && month ? `${year}-${month}` : article.date
      }
    })
})

function buildQuery(category: string, page: number) {
  const query: Record<string, string> = {}
  if (category !== 'all') query.category = category
  if (page > 1) query.page = String(page)
  return query
}

function selectCategory(category: string) {
  void router.push({ query: buildQuery(category, 1) })
}

function changeNewsPage(nextPage: number) {
  const target = Math.min(Math.max(nextPage, 1), newsPageCount.value)
  if (target === newsPage.value) return
  void router.push({ query: buildQuery(activeCategory.value, target) })
}
</script>

<template>
  <div class="brief-page news-page">
    <PageHero
      class="brief-hero"
      page-key="news"
      eyebrow="Newsroom"
      title="关注气凝胶产业"
      highlight="最新进展"
      description="记录科研、产品、项目与产业合作的重要节点。"
      image="/images/launch-2.jpg"
    />

    <nav class="technology-subnav news-category-nav" aria-label="新闻分类">
      <div class="container">
        <button
          v-for="category in categories"
          :key="category.code"
          :class="{ active: activeCategory === category.code }"
          type="button"
          @click="selectCategory(category.code)"
        >
          {{ category.name }}
        </button>
      </div>
    </nav>

    <section class="section news-archive-section">
      <div class="container">
        <div v-if="visibleArticles.length" class="news-index-list">
          <NuxtLink
            v-for="(item, index) in visibleArticles"
            :key="item.id"
            class="news-index-row"
            :class="{ featured: newsPage === 1 && index === 0 }"
            :to="`/news/${item.slug}`"
          >
            <time class="news-index-date" :datetime="item.date">
              <strong>{{ item.dateDay }}</strong>
              <span>{{ item.dateYearMonth }}</span>
            </time>
            <div class="news-index-copy">
              <small>{{ item.categoryName }} · {{ item.date }}</small>
              <h2>{{ item.title }}</h2>
              <p v-if="item.summary">{{ item.summary }}</p>
              <b>查看详情 →</b>
            </div>
            <img :src="item.image" :alt="item.title" decoding="async" loading="lazy">
          </NuxtLink>
        </div>
        <p v-else class="empty-state">该栏目暂无已发布内容。</p>
        <nav v-if="newsPageCount > 1" class="news-index-pager" aria-label="新闻列表分页">
          <button :disabled="newsPage <= 1" type="button" @click="changeNewsPage(newsPage - 1)">← 上一页</button>
          <span>第 {{ newsPage }} / {{ newsPageCount }} 页</span>
          <button :disabled="newsPage >= newsPageCount" type="button" @click="changeNewsPage(newsPage + 1)">下一页 →</button>
        </nav>
      </div>
    </section>
  </div>
</template>
