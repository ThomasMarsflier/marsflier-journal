# Marsflier Journal

个人数字花园。使用 Next.js App Router、React、TypeScript、Tailwind CSS 和 Supabase，支持随笔、闪念、摄影、书影音和访客空间。

## 本地运行

使用与部署环境一致的 Node.js 版本，在项目根目录运行 `npm ci`。在本地创建不提交到 Git 的 `.env.local`，填写测试项目的 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`。未配置时首页使用示例资料，登录及正文读取需要 Supabase。

运行 `npm run dev`，访问 [本地首页](http://localhost:3000)。站点资料在 `/admin/profile` 管理。社交链接中的邮箱使用 `mailto:`，没有公开邮箱时可直接省略。

## 验证与发布

- 运行 `npm run lint`、`npx tsc --noEmit` 和 `npm run build`。构建需要能访问 Google Fonts。
- 在手机及窄桌面窗口检查画廊搜索、登录面板和关闭按钮。用未填写摘要、超过 320 字的测试随笔，对比弹窗与独立页面末段。
- 正文接口要求登录，政见专栏另需解锁或管理员身份。Supabase 数据库权限需在对应项目中独立核对。
- 本站的腾讯云 EdgeOne Pages 绑定 `main`，推送会触发生产部署。发布后核对部署记录和线上效果。回滚时可在独立分支撤销对应提交，复核后合入 `main`。
