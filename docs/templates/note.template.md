---
# 填写说明：复制到临时草稿文件后使用 `node scripts/import-content.mjs --collection notes --file <你的文件>` 校验
# 正式手稿请从 N-0001 开始按次分配，严禁使用 N-9000..N-9999（仅限开发测试样例）
archiveId: N-0001
slug: example-course-chapter
aliases: []
title: 课程手稿标题（替换为经审核的真实标题）
summary: 用一两句话概括核心定理、推导范围或笔记要点，用于目录列表与摘要元数据。
lang: zh-CN
publishedAt: "YYYY-MM-DD"
# updatedAt: "YYYY-MM-DD"          # 可选；若填写则必须晚于或等于 publishedAt
category: mathematics               # mathematics | computing | architecture | research | tools
series: 专题系列名称                 # 可选，例如：泛函分析基础
course: 课程名称                     # 可选，例如：实变与泛函分析
chapter: 1                           # 可选，正整数
chapterTitle: 第一章 章节标题         # 可选
order: 1                             # 可选，同课程内排序正整数
tags: ["analysis"]
visibility: draft                    # 审定准备就绪后再改为 public；未完成稿保持 draft（不进入 clean 产物）
featured: false                      # 是否可参与首页精选候选
# featuredOrder: 1                   # 可选，正整数
fixture: false                       # 正式内容固定为 false
relatedIds: []                       # 仅可引用已公开发布且非 fixture 的 archiveId
# formula: "||T||_op = sup_{||x|| <= 1} ||Tx||_Y"
# pdfUrl: "/assets/notes/example-course-chapter.pdf"   # 仅可填写已批准公开的 PDF 路径或 https:// 链接；draft 禁止放文件进 public/
# cover:
#   src: "/assets/notes/example-course-chapter-cover.webp"   # 须真实存在于 public/ 且经过隐私元数据清理
#   alt: "清晰描述图像或结构图含义的替代文本（不得使用占位词）"
#   aspect: landscape                # landscape (width >= height) | portrait (height >= width)
#   width: 1200
#   height: 800
---

## 1. 引言与记号

在此撰写正文。数学公式默认使用行内 `$...$` 与独立公式块 `$$...$$`，构建期由 KaTeX 静态渲染：

$$
f(x) = \int_a^b K(x, y)\,g(y)\,dy.
$$

## 2. 主要结论与证明

可使用有序标题生成局部目录（至少 2 个 `##` / `###` 标题时自动出现目录折叠框）。
