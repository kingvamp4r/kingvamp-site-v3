---
archiveId: P-9001
slug: sample-archive-foundation
title: 示例作品：数字档案馆静态基线与竖版封面测试（Dev Fixture）
summary: 用于验证竖版 3:4 封面展示、独立于最近 6 条的精选排序以及作品档案详情页呈现的开发测试样例（Dev Fixture）。
lang: zh-CN
publishedAt: "2026-12-01"
updatedAt: "2026-12-10"
category: architecture
tags: ["astro", "archive", "fixture"]
visibility: public
featured: true
featuredOrder: 1
fixture: true
status: active
stack: ["Astro 5", "TypeScript", "KaTeX"]
relatedIds: ["N-9001"]
cover:
  alt: "3:4 竖版档案封面几何示意图（Dev Fixture）"
  aspect: portrait
  fixturePlate: portrait-arch
---

## 1. 项目概述

本文件为 **开发预览专用作品档案（Dev Fixture）**，设置于较早发布日期（`2026-12-01`）且带有竖版 3:4 几何封面，用于验证精选区与最近列表的独立排序及竖版构图适配。

## 2. 设计决策

1. 采用原生 Astro 文件路由与构建期静态化，保证关闭 JavaScript 时仍可完整访问。
2. 将维护状态与实时可用性解耦，不输出模拟运维指标。
