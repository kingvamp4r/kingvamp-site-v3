---
archiveId: N-0003
slug: sample-long-title-no-cover
title: 长标题与无封面边界测试：Topological Dualities in Finite-Dimensional Normed Vector Spaces & Archival Indexing（Dev Fixture）
summary: 用于验证超长中英文混排标题、缺失封面时的纯排版降级处理，以及当存在超过 6 篇更新条目时精选条目仍独立保留在首页（Dev Fixture）。
lang: zh-CN
publishedAt: "2026-12-03"
category: research
tags: ["typography", "boundary", "fixture"]
visibility: public
featured: true
featuredOrder: 3
fixture: true
relatedIds: ["N-0001"]
---

## 1. 边界测试目的

本测试样例故意设置于较早日期（`2026-12-03`），晚于最新 6 篇条目之外，同时省略 `cover` 并使用超长中英文混排标题，以验证：

1. `FeaturedSpread` 精选区独立于「最近入档（最多 6 条）」选取，不会因新文章增加而被挤出精选位。
2. 缺失封面时采用克制的纯文字排版，不插入虚构图片或占位裂图。
3. 中英文长标题在 `320px`–`1920px` 下自然折行而不撑破网格。
