# 部署与运维

## 边界

前端由 Hugo 构建；Waline 是独立评论服务，PostgreSQL 是唯一评论数据源。Buttondown 管理邮箱订阅、确认与退订。项目不再维护内容导入器、自制压测器或独立订阅后台。

`npm run dev` 读取 `.env`，探测本地 Waline。失败只关闭评论，不影响 newsletter 配置；不会自动等待数据库或拉取镜像。生产构建只接受显式 `SITE_URL` 和公开 HTTPS `WALINE_URL`，不会沿用本地 `WALINE_BROWSER_URL`。不要将私密值放入 `HUGO_PARAMS_*`。

## 初始化

复制 `.env.example` 为 `.env`，为数据库密码和 JWT 分别生成随机值：

```sh
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
npm run comments:start
```

数据使用持久卷。在新克隆的 `qiming-log` 目录启动时，默认卷名是 `qiming-log_waline-postgres-data`。已有安装更改目录名称前，先用 `docker compose ls` 查看当前项目名，并将该名字填入本机 `.env` 的 `COMPOSE_PROJECT_NAME`。迁移后用 `docker compose ps -q waline-db` 核对数据库容器 ID，再启动或恢复服务。

首个注册账号成为管理员。请自行在 `/ui` 注册并保存凭据，完成本地账号设置后再公开后端。`npm run comments:status` 只显示配置状态，不打印密钥。

## 旧本机数据库迁移

官方初始化 SQL 只对空数据卷生效，已有卷不会重新初始化。旧库需先备份，再执行无损兼容迁移：

```sh
npm run comments:backup
docker compose exec -T waline-db psql -U waline -d waline -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/002-legacy-compatibility.sql
```

若修改过库名/用户名，替换对应参数。迁移只补充字段、拓宽头像字段和建立索引。升级上游前先检查 schema 变更，在恢复副本上验证。

Dependabot 会跟踪镜像更新，但 PostgreSQL 跨大版本升级必须单独规划 `pg_upgrade` 或逻辑备份迁移，因此不自动提出这类替换。补丁更新仍按验收结果处理。

## 备份与恢复

`npm run comments:backup` 使用容器内的 `pg_dump --format=custom`，通过二进制文件句柄保存到 `.local/backups/`，避免 PowerShell 文本重定向破坏归档。

```sh
npm run comments:restore -- .local/backups/your-backup.dump --database waline_restore_20261207
```

恢复仅创建新数据库，同名库或当前使用的库会被拒绝。核对恢复库的表、评论和账号后，才在维护窗口调整 `WALINE_DB_NAME` 并重启，保留原库直到验收完成。恢复失败可能留下部分恢复的新库，先检查原因再处理。

备份含账号、邮箱和评论等私密数据，须另行保存在受控位置。停止正常站点用 `npm run comments:stop`，不要用 `docker compose down --volumes`。测试只清理带随机后缀的独立验收项目。

## 验收

`npm run comments:check` 使用 PostgreSQL tmpfs 和 Mailpit，验证投稿、审核、作者通知及备份恢复。测试端口 `18360`、`18025` 必须空闲。测试不读取本机 SMTP 凭据，不向真实邮箱发信。

Mailpit 成功只能证明集成流程。QQ SMTP 必须使用真实配置做一次收信验收，由邮箱主人确认到达。

## 公开后端和 Pages

服务器部署 Waline / PostgreSQL，数据库保持内部网络隔离，Waline 放在 HTTPS 反向代理后。`WALINE_BROWSER_URL` 填评论服务的外部 HTTPS 地址，`WALINE_SECURE_DOMAINS` 包含站点和评论服务的主机名。

Waline 按文章相对于站点首页的路径识别评论，例如 `/posts/my-article/`。根域和 Pages 项目子路径使用同一标识。后端 `WALINE_SITE_URL` 填完整站点地址并省略末尾斜杠，例如 `https://ming-1984.github.io/qiming-log`。Waline 将这个地址、评论标识和 `#评论ID` 拼成通知链接。更换域名或站点前缀时同步更新后端地址，并从一封测试通知打开文章核对定位。

如果某篇文章已有评论使用其他标识，可在恢复副本中核对旧标识，并在该文 front matter 填 `walinePath: "/archived-blog/posts/my-article/"`，逐字保留原路径、编码和末尾斜杠。部署前检查旧标识拼出的邮件地址。如果站点地址与标识重复包含同一前缀，应为该地址配置通往原文的重定向，并测试邮件定位。

完成管理员、SMTP 和恢复演练后，再为 Pages 配置公开 `WALINE_URL`。密钥保存在后端 secret store。首次上线由所有者将 Pages 的 Source 设为 GitHub Actions。在 Settings → Environments → `github-pages` 的 Deployment branches and tags 选择 Selected branches and tags，只添加 Branch `main`。这个环境规则由 GitHub 执行，分支中的工作流修改无法改变它。由所有者从 Actions 对已审核合并的 `main` 手动运行部署。

如需在 GitHub 环境层也逐次审批发布，可将 Required reviewers 设为 `Ming-1984`，允许所有者审批自己发起的部署，并关闭管理员绕过。配置后在环境设置中核对生效的分支和审批人。

没有 `WALINE_URL` 时不加载评论客户端，没有 newsletter 用户名时保留 RSS。自定义域名从 Pages 的实际配置生成 canonical、RSS 和资源地址。
