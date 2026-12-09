---
title: 排版样例
date: 2026-12-09
---

# 半马尔可夫模型的结果摘要

这是一段**中文正文**，夹杂 English words 和数字 1,234.56。行距、字号和版心宽度参照 Claude 的阅读视图，长段落读起来不累。链接写成 [Claude](https://claude.ai) 这样，下划线很淡。

## 主要结果

| 指标 | 估计值 | 95% CI |
|---|---:|---|
| HR（首发 → CMM） | 1.32 | 1.18–1.47 |
| 中位逗留时间（年） | 4.6 | 4.1–5.2 |
| 样本量 | 12,483 | — |

### 公式

行内公式 $\lambda(t)=\lambda_0(t)\exp(\beta^\top x)$，以及独立公式

$$
S(t \mid x) = \exp\left(-\int_0^t \lambda(u \mid x)\,du\right)
$$

### 代码

```r
fit <- coxph(Surv(time, status) ~ pm25 + age + sex, data = d)
summary(fit)$conf.int
```

行内代码 `LC_ALL=en_US.UTF-8 Rscript`。

> 引用块用左侧细线，文字颜色稍浅。

- 第一项
- 第二项
  - 子项
- [x] 已完成的任务
- [ ] 未完成的任务

1. 有序列表
2. 第二条[^1]

---

[^1]: 这是一条脚注。
