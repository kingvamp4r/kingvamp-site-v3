---
# 填写说明：复制到临时草稿文件后使用 `node scripts/import-content.mjs --collection projects --file <你的文件>` 校验
# 正式作品请从 P-0001 开始按次分配，严禁使用 P-9000..P-9999（仅限开发测试样例）
archiveId: P-0001
slug: example-project-record
aliases: []
title: 作品项目标题（替换为经审核的真实项目名称）
summary: 简明说明项目定位、解决的问题与公开范围。
lang: zh-CN
publishedAt: "YYYY-MM-DD"
# updatedAt: "YYYY-MM-DD"
category: architecture              # mathematics | computing | architecture | research | tools
tags: ["astro", "systems"]
visibility: draft                    # 仅已审核公开条目可设为 public
featured: false
# featuredOrder: 1
fixture: false
status: active                       # active | experimental | maintenance | archived
stack: ["TypeScript", "Astro"]
relatedIds: []                       # 仅可引用已公开非 fixture 的 archiveId
# repoUrl: "https://github.com/kingvamp4r/<verified-public-repo>"
# demoUrl: "https://kingvamp.asia/<verified-public-path>/"
# cover:
#   src: "/assets/projects/example-project-architecture.webp"
#   alt: "描述系统架构图或经审核界面截图的真实说明"
#   aspect: landscape                # landscape (width >= height) | portrait (height >= width)
#   width: 1200
#   height: 800
---

## 1. 项目背景与目标

说明动机与面向的真实使用场景；不得包含私有仓库地址、内网端口、主机名或未授权系统拓扑。

## 2. 关键设计与工程决策

1. 记录架构取舍与兼容性边界。
2. 如附带系统示意图或公开截图，可置于 `public/assets/projects/<slug>/` 并使用 `<figure>` 或 Markdown 图片配合明确 `alt` 说明（请先剥离 EXIF/地理位置元数据）。

## 3. 已核实成果与引用

仅列出可公开验证的文档、仓库或发布版本链接。
