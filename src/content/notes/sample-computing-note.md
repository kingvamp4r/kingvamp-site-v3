---
archiveId: N-0002
slug: sample-computing-note
aliases: ["N-02", "note-02"]
title: 示例手稿：静态归档路由与兼容性验证（Dev Fixture）
summary: 用于验证多分类索引、静态代码块溢出控制以及同集合相邻文章导航的开发测试手稿。
lang: zh-CN
publishedAt: "2026-12-09"
category: computing
tags: ["astro", "routing", "fixture"]
visibility: public
featured: false
fixture: true
relatedIds: ["N-0001"]
---

## 1. 路由隔离原则

本条为 **Dev Fixture**，用于测试 `/notes/` 目录页分类筛选与 `/notes/<slug>/` 详情页渲染。

```text
/                   -> 首页总览与旧版 Hash 兼容器
/notes/             -> 手稿目录（不依赖 JS 即可阅读完整索引）
/notes/<slug>/      -> 独立手稿静态页面（含构建期 KaTeX 与局部目录）
/projects/          -> 作品档案目录
/lab/               -> 实验室工具注册表
/about/             -> 关于页面
/infrastructure/    -> 公开服务边界说明
/changelog/         -> 版本变更记录
/404.html           -> 未匹配路径页面
```

## 2. 边界检查

所有旧版 Hash 链接（例如 `#/notes`、`#/tools`、`#/notes/N-0001`）仅在根路径由轻量化兼容器按白名单分发，不影响普通页面锚点跳转。
