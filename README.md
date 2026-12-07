# 渺小与宏观的共振

骐铭的个人网站。追寻内容大于形式的创造，渺小与宏观的共振。

[阅读 qiming-log](https://ming-1984.github.io/qiming-log/) · [订阅 RSS](https://ming-1984.github.io/qiming-log/index.xml)

基于 [Hugo](https://gohugo.io/) 和 [PaperMod](https://github.com/adityatelange/hugo-PaperMod)。Markdown 写作，原生 RSS、归档、标签和搜索；可选 [Waline](https://waline.js.org/) 评论和 [Buttondown](https://buttondown.com/) 邮箱订阅。

## 本地预览

需要 Node.js 24、Git 和 [.hugo-version](.hugo-version) 指定版本的 Hugo。Hugo 0.170 起标准版包含原 Extended 的图像能力，无需单独安装 Extended，见 [官方安装文档](https://gohugo.io/installation/)。

```sh
git clone --recurse-submodules https://github.com/Ming-1984/qiming-log.git
cd qiming-log
npm ci
npm run assets
npm run dev
```

访问 <http://127.0.0.1:1313/>。预览不依赖 Docker；评论不可用时仍可阅读和订阅 RSS。`HUGO_BIN` 可指定 Hugo 路径，也支持 `.local/tools/hugo/hugo.exe`（Windows）或 `.local/tools/hugo/hugo`。

`npm run dev -- --drafts` 仅供本地预览草稿；`PORT` 可覆盖默认端口。

## 写作

```sh
hugo new content posts/my-new-article.md
```

按 [archetypes/posts.md](archetypes/posts.md) 填写标题、发布日期、摘要、描述和标签。标题由模板渲染，正文从首段或二级标题开始。预览时检查手机上的首屏和目录，核对引文、时间与署名。私密草稿应留在本地，公开仓库里的 Markdown 可直接阅读。

审核后将 `draft` 改为 `false`，文章会进入归档、搜索和 RSS。首页按发布日期展示最近 3 篇文章，同时按 `featuredOrder` 展示最多 3 篇 `featured: true` 的代表作和各自摘要。适合顺序阅读的文章可以编入[主题导读](content/topics.md)，用 Hugo 的 `relref` 链接原文。修订时更新 `lastmod` 并沿用原网址。

引用外部事实时附上原始来源并区分个人观点。不要将内部文档或未经审核的素材直接放进 `content/`。旧批量导入和内容重写脚本已退役；构建、检查和资源生成不会重写文章。

## 检查与构建

```sh
npm run assets
npm run audit
npm run check
```

检查在临时目录模拟根域名和 `/qiming-log/` 子路径部署，验证内部链接、图标、结构化数据、订阅配置、RSS/搜索一致性和草稿隔离。测试额外加入公开文章，确保新增文章不受历史数量限制。

生产构建必须显式提供 HTTPS 地址：

```powershell
$env:SITE_URL = "https://ming-1984.github.io/qiming-log/"
npm run build
```

Linux/macOS：`SITE_URL=https://ming-1984.github.io/qiming-log/ npm run build`。输出为 `public/`，不提交生成目录。生产构建拒绝本机、HTTP 和含凭据的 URL，将 Hugo 警告视为失败。

## 评论与邮件

1. 复制 `.env.example` 为 `.env`，设置独立随机的数据库密码和 JWT。
2. 启动 Docker，运行 `npm run comments:start`，再运行 `npm run dev`。
3. 在 <http://127.0.0.1:8360/ui> 自行注册首个账号，成为管理员。
4. 运行 `npm run comments:status` 查看管理员和 SMTP 状态。

评论默认审核，不展示浏览器与归属地。数据库只在容器网络开放，Waline 默认仅监听宿主机回环地址。客户端从官方包仅打包评论入口，排除未使用组件；上游安全公告及处理方式见 [SECURITY.md](SECURITY.md)。

QQ 邮箱用于评论通知、回复和账号邮件，按 [QQ 接入说明](docs/qq-mail.md) 配置。真实授权码只写入本机 `.env` 或后端部署平台的 secret store。

```sh
npm run comments:check
npm run comments:backup
npm run comments:restore -- .local/backups/your-backup.dump --database waline_restored
```

集成测试使用独立 Compose 项目、临时数据库和 Mailpit，验证评论投稿、审核、通知和恢复，不向真实邮箱发信，不删除正常站点的数据卷。恢复命令只创建新数据库，详见 [运维说明](docs/operations.md)。

## 订阅

RSS 默认可用。配置 `BUTTONDOWN_USERNAME` 后显示官方邮箱表单；新文章邮件需在 Buttondown 后台配置 RSS automation。未配置时只展示可用的 RSS，不展示失效表单。

## GitHub 部署

- `Validate` 工作流检查站点、依赖及隔离评论流程。
- `Deploy GitHub Pages` 手动触发。先在 Settings → Pages 将 Source 设为 GitHub Actions，再从 Actions 运行。
- 可选 repository variables：`WALINE_URL`（公开 HTTPS 评论服务地址）、`BUTTONDOWN_USERNAME`。
- Pages 只托管静态文件，Waline / PostgreSQL 需独立部署。SMTP 密钥不得放入前端构建变量。
- 自定义域名先配置 Pages 和 DNS，工作流使用 Pages 返回的实际 `base_url` 构建。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `content/`、`archetypes/` | 已审核内容和 Hugo 新文章模板 |
| `layouts/`、`assets/` | 必要模板覆盖、样式、头像和图标源文件 |
| `static/` | 图标、分享图、可复现的评论客户端产物 |
| `themes/PaperMod/` | 固定提交的上游子模块，保持无本地修改 |
| `database/waline/` | 官方初始化 SQL 与兼容迁移 |
| `scripts/`、`tests/` | 构建接入、原生备份恢复和回归验收 |

## 许可证

自有代码使用 [MIT](LICENSE)。文章和个人头像不在 MIT 授权范围，见 [内容授权](CONTENT_LICENSE.md)。依赖保留各自许可证，见 [第三方说明](docs/third-party.md)。`.env`、评论数据、备份、本机归档和历史素材清单均不进入公开仓库。
