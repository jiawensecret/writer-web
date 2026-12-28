# README

### 基本架构

1. dashboard 主后台 go+umijs 后台（不带登录）
2. login 后台 公用登录主体 跳转回原网页并将 token 送过去 go+umijs。
3. login 进入后通过权限判断 dashboard 里配置的 product，点击跳转到对应的 product。
4. product 区分 category 有比较重的整个后台 也有轻量的工具 比如 chatgpt 的封装

### Orbit 渲染工作台

访问 `/orbit`，未登录时转到 `/login`，支持 begin 账号登录和原有本地 token。开发时可执行 `BEGIN_API=http://127.0.0.1:8002 npm run dev`。生产执行 `npm run build` 后将 `dist/` 发布到站点根目录，将 `/api/` 同源代理到 begin，并将页面路由回退到 `index.html`。

先按 begin 仓库的 `devops/orbit.md` 配置目录、渲染节点和 `devops/orbit-rbac.sql`。普通账号需要 `orbit:read` 才能查看自己的任务，提交和变更另需 `orbit:manage`。节点密钥只配置在 begin 和对应的渲染机上。
