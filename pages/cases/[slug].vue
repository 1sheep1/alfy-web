<script setup lang="ts">
import type { ApiCaseDetail } from '~/types/api'
import { useApiClient } from '~/composables/useApi'
import { mapCase } from '~/composables/useContentMapper'
import { breadcrumbJsonLd } from '~/utils/json-ld'

const route = useRoute()
const { resolveMediaUrl } = useApiClient()
const { data } = await useApi<ApiCaseDetail>(
  `public-case-${String(route.params.slug)}`,
  `/public/cases/${encodeURIComponent(String(route.params.slug))}`,
  { optional: true }
)
if (!data.value) throw createError({ statusCode: 404, statusMessage: '案例不存在或尚未发布' })
const item = computed(() => data.value ? mapCase(data.value, resolveMediaUrl) : null)
const { settings: globalSeo } = await useGlobalSeo()
await usePageSeo({
  title: () => item.value?.seo?.title || item.value?.title || '案例详情',
  description: () => item.value?.seo?.description || item.value?.summary || '',
  keywords: () => item.value?.seo?.keywords || '',
  image: () => item.value?.image || '',
  type: 'article',
  jsonLd: () => item.value ? [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: item.value.title,
      description: item.value.summary,
      image: item.value.image ? [new URL(item.value.image, globalSeo.value.canonicalOrigin).toString()] : undefined,
      mainEntityOfPage: new URL(route.path, globalSeo.value.canonicalOrigin).toString(),
      publisher: { '@id': `${globalSeo.value.canonicalOrigin}/#organization` }
    },
    breadcrumbJsonLd(globalSeo.value.canonicalOrigin, [
      { name: '首页', path: '/' },
      { name: '应用与案例', path: '/applications' },
      { name: item.value.title, path: route.path }
    ])
  ] : null
})
const structuredSections = computed(() => {
  if (!item.value) return []
  return [
    { label: '项目背景', value: item.value.background || '' },
    { label: '客户需求', value: item.value.customerNeed || '' },
    { label: '解决方案', value: item.value.solution || '' },
    { label: '实施过程', value: item.value.implementation || '' },
    { label: '应用成效', value: item.value.resultSummary || '' }
  ].filter(entry => entry.value.trim())
})
const relatedProducts = computed(() => item.value?.relatedProducts ?? [])
</script>

<template>
  <div v-if="item" class="content-detail-page">
    <PageHero
      :eyebrow="`${item.category}${item.location ? ` · ${item.location}` : ''}`"
      :title="item.title"
      :description="item.summary"
      :image="item.image"
    />
    <section v-if="structuredSections.length" class="section section-muted">
      <div class="container case-structured-grid">
        <article v-for="section in structuredSections" :key="section.label" class="case-structured-card">
          <h2>{{ section.label }}</h2>
          <p>{{ section.value }}</p>
        </article>
      </div>
    </section>
    <section v-if="item.contentHtml" class="section"><div class="container"><div class="cms-rich-text article" v-html="item.contentHtml" /></div></section>
    <section v-if="relatedProducts.length" class="section section-muted">
      <div class="container case-related-products">
        <h2>相关应用产品</h2>
        <div class="button-row">
          <NuxtLink
            v-for="product in relatedProducts"
            :key="product.id"
            class="button button-outline"
            :to="`/products/${product.slug}`"
          >
            {{ product.name }} →
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.case-structured-grid {
  display: grid;
  gap: 20px;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
}

.case-structured-card {
  padding: 24px 26px;
  border: 1px solid #dfe5e8;
  border-radius: 12px;
  background: #fff;
}

.case-structured-card h2 {
  margin: 0 0 10px;
  color: #152f36;
  font-size: 18px;
}

.case-structured-card p {
  margin: 0;
  color: #4b5c63;
  line-height: 1.75;
  white-space: pre-line;
}

.case-related-products h2 {
  margin: 0 0 18px;
  color: #152f36;
  font-size: 22px;
}
</style>
