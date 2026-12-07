# 仓库访问与合并控制

## 当前执行规则

仓库保持公开，访客可以阅读、fork 和提出 PR。当前唯一有写入和管理权限的账号为 `Ming-1984`；未配置 deploy key 或其他人工协作者。

GitHub 上有两组独立且已启用的规则，覆盖 `main` 和默认分支：

1. **Main updates require Ming-1984**：限制分支更新，仅 `Ming-1984` 用户能通过 PR 执行合并。没有机器人、GitHub App 或通用管理员角色的豁免。
2. **Main integrity and required CI**：禁止删除、强推和合并提交；必须通过 PR 更新，必须通过 GitHub Actions 的 `site` 与 `comments` 检查，并保持与目标分支最新状态一致、解决审查讨论。此规则集没有任何豁免人，仓库拥有者也不能跳过这些检查。

只允许 squash merge。自动合并关闭，Dependabot 只能提出更新，不获得合并权限。

这是单维护者仓库，因此没有设置“至少另一人批准”的门槛，避免拥有者自己的 PR 无人可批准。权限控制由独立的“仅拥有者可合并”规则执行；其他人的 approval 不会授予他们合并权限。`CODEOWNERS` 用于审查分配，不能替代服务器端规则。

## Actions 与凭据

- 默认 `GITHUB_TOKEN` 为只读，不允许 Actions 提交批准性 review。
- 所有外部 fork 贡献者的工作流均需维护者批准后运行。
- Actions 强制固定完整提交 SHA，仅允许 GitHub 官方 Actions，以及当前明确固定的 Hugo setup action。
- 没有启用根据评论、PR 标题或 CI 成功自动合并的工作流；PR 检查不接收 QQ SMTP 或数据库凭据。
- GitHub secret scanning 和 push protection 已开启。私密配置仍只保存在本机 `.env` 或后端 secret store。

## 操作约定

所有更改先进入主题分支和草稿 PR。拥有者明确确认具体 PR 后才可合并；登录了拥有者的账号不等于获得合并授权。维护者不要为了交付临时关闭规则、绕过检查或把其他账号加入豁免列表。

后续增加协作者、修改 Actions 来源或升级 Hugo setup action 时，应同时复查有效规则和 Actions allowlist。不要仅凭某个 JSON 文件或页面截图判断保护已生效，应读取 GitHub 的 `rules/branches/main`、协作者权限及 Actions 配置确认。

设置入口：[规则集](https://github.com/Ming-1984/personal-website/settings/rules)、[Actions](https://github.com/Ming-1984/personal-website/settings/actions)。
