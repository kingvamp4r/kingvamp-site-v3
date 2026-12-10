---
archiveId: P-0001
slug: sample-archive-foundation
title: 示例作品：数字档案馆静态基线（Dev Fixture）
summary: 用于验证 /projects/ 目录与 /projects/<slug>/ 独立项目档案详情页的开发测试样例。
lang: zh-CN
publishedAt: "2026-12-10"
category: architecture
tags: ["astro", "archive", "fixture"]
visibility: public
featured: true
fixture: true
status: active
stack: ["Astro 5", "TypeScript", "KaTeX"]
relatedIds: ["N-0001"]
---

## 1. 项目概述

本文件为 **WP1 项目档案 Dev Fixture**，用于检验作品目录页与独立项目详情路由 `/projects/sample-archive-foundation/` 的构建与渲染，不包含未核实的生产发布数据。

## 2. 设计决策

1. 采用原生 Astro 文件路由与构建期静态化，保证关闭 JavaScript 时仍可完整访问。
2. 将维护状态与实时可用性解耦，不输出模拟运维指标。
