# 第三方来源

| 组件 | 固定来源 | 许可证 / 用途 |
| --- | --- | --- |
| Hugo | `.hugo-version`：0.171.1 | Apache-2.0，静态构建 |
| PaperMod | 子模块提交 `118119693d8b5ac211b939775678310973bcb232` | MIT，保持上游原样 |
| Waline server | `lizheming/waline:1.43.4`，Compose 固定 digest | 上游 GPL-2.0，独立后端 |
| PostgreSQL schema | [上游提交 c4b0f1e](https://github.com/walinejs/waline/blob/c4b0f1ebb9a7970d36493d4c3580f3f43e098fa5/assets/waline.pgsql) | 原样收录 `database/waline/001-schema.sql`，同目录保留上游许可证 |
| Waline client | npm `@waline/client@3.16.3`，见 lockfile | MIT，只打包官方 `init` 入口 |
| PostgreSQL | `postgres:16-alpine`，Compose 固定 digest | PostgreSQL License，评论存储 |
| Mailpit | `axllent/mailpit:v1.34.1` | MIT，仅隔离邮件验收 |
| Buttondown | 官方表单和 RSS automation | 可选托管订阅服务 |

其他开发依赖由 `package-lock.json` 记录版本、来源和完整性。客户端从锁定官方 npm 包经 esbuild 生成，不手工修改压缩产物，不依赖浮动 CDN。

项目只维护必要前端定制、部署接入和回归检查，不维护主题 fork、自研账号、迁移器或订阅后台。
