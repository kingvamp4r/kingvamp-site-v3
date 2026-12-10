---
archiveId: N-9001
slug: sample-katex-theorem
aliases: ["N-01"]
title: 示例手稿：可分扩张与算子范数基础笔记（Dev Fixture）
summary: 用于开发验证的数学手稿样例，测试横版 3:2 几何封面、目录生成、课程章节组织与构建期 KaTeX 公式排版。
lang: zh-CN
publishedAt: "2026-12-10"
category: mathematics
series: 泛函分析基础
course: 实变与泛函分析
chapter: 2
chapterTitle: 赋范线性空间与有界算子
order: 1
tags: ["algebra", "analysis", "fixture"]
visibility: public
featured: true
featuredOrder: 2
fixture: true
relatedIds: ["N-9002", "P-9001"]
formula: "||T||_op = sup_{||x|| <= 1} ||Tx||_Y"
cover:
  alt: "3:2 横版几何排版封面示意图（Dev Fixture）"
  aspect: landscape
  fixturePlate: landscape-grid
---

## 1. 设问与记号

本文件为 **开发与测试专用示例手稿（Dev Fixture）**，仅在开发预览或启用测试标志时出现，干净生产构建不会收录。

设 $X, Y$ 为赋范线性空间，$T: X \to Y$ 为线性映射。对任意非零向量 $x \in X$，其算子范数记作：

$$
\|T\|_{\mathrm{op}} = \sup_{\|x\|_X \le 1} \|Tx\|_Y = \sup_{x \neq 0} \frac{\|Tx\|_Y}{\|x\|_X}.
$$

## 2. 长公式横向溢出测试

在窄屏（例如 `320px`）阅读环境下，较长的推导公式应在独立数学容器内横向滚动，而不撑宽整个页面：

$$
\mathcal{I}(f; a, b) = \int_{a}^{b} \left( \sum_{k=1}^{n} \alpha_k \phi_k(t) + \int_{a}^{t} K(t, s)\,\psi(s)\,ds \right) dt = \sum_{k=1}^{n} \alpha_k \langle 1, \phi_k \rangle_{L^2([a,b])} + \iint_{a \le s \le t \le b} K(t, s)\,\psi(s)\,ds\,dt.
$$

> 注：以上公式用于检验响应式容器溢出隔离与无 JS 环境下 KaTeX 静态输出效果。
