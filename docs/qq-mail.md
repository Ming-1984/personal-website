# QQ 邮箱接入

QQ SMTP 用于 Waline 评论通知、回复和账号邮件。文章订阅使用 RSS / 可选 Buttondown，不另建订阅名单、确认和退订后台。

## 获取授权码

登录 [QQ 邮箱](https://mail.qq.com/)。[官方帮助](https://help.mail.qq.com/detail/106/985)的新版入口：右上角头像 → 设置 → 账号与安全 → 安全设置。旧版可能显示“设置 → 账户”。

开启 POP3/IMAP/SMTP，按提示自行验证身份，再生成本站专用授权码。第三方登录使用授权码。不要将授权码发到聊天、Issue 或仓库。

## 配置

在本机 `.env` 填写：

```env
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-account@qq.com
SMTP_PASS=your-authorization-code
SENDER_EMAIL=your-account@qq.com
SENDER_NAME=骐铭
AUTHOR_EMAIL=your-account@qq.com
```

发件地址与认证邮箱保持一致。`AUTHOR_EMAIL` 可使用其他由你掌控的收件地址。

```sh
npm run comments:start
npm run comments:status
```

Compose 在环境变化后重新创建 Waline 容器，数据库卷保留。状态检查不打印授权码，也不能代替收信验收。

## 实际验收

1. 自行在 `/ui` 注册首个管理员并登录。
2. 用阅读者身份提交一条留言，确认未审核时不公开、后台能看到。
3. 在 `AUTHOR_EMAIL` 确认通知，再验证管理员回复的邮件通知。
4. 若失败，检查错误类别，不公开包含密钥或个人邮件内容的日志。

QQ 可能触发发信频率或反滥用限制，结果以服务返回和收件箱为准。更改邮箱密码或撤销授权码后需重新配置。生产服务器单独配置这些变量，不把授权码放入 Pages 构建变量。
