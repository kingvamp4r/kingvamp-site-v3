---
archiveId: N-0006
slug: sample-note-06
title: 示例手稿 06：目录索引稳定排序验证（Dev Fixture）
summary: 用于最近入档 6 条上限测试的第 6 篇开发测试手稿（Dev Fixture）。
lang: zh-CN
publishedAt: "2026-12-05"
category: architecture
tags: ["archive", "fixture"]
visibility: public
featured: false
fixture: true
relatedIds: ["N-0002"]
---

## 1. 排序规则

当不同条目发布日期相同时，按固定档案编号升序稳定排列，避免构建结果随文件系统遍历顺序漂移。
