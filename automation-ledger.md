# AI for Money Automation Ledger

| 日期 | 动作/新增配方 | 站点与部署状态 | 变现/点击数据 | 下一步 |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-09 | 初始化定时台账 | 关联 `/Users/geir/Downloads/AI/ai-for-money` | 待统计 | 巡检线上可用性、更新 `recipes.json` 实战搞钱案例 |
| 2026-12-09 01:36 | 新增第 25 条实测案例 `kokoro-voiceover-studio`（Kokoro-82M + Kokoro-FastAPI 开源商用配音替代 ElevenLabs，已验证 `github.com/hexgrad/kokoro`、`remsky/Kokoro-FastAPI` HTTP 200）；优化 `workbench.js` 项目详情弹窗直达 0% 抽成收款页生成、修复悬赏雷达话术归因域名为 `https://ai-for-money.psyverse.fun/`、同步更新 `recipes-en.json` / `i18n.js` / `index.html` | 线上巡检正常：`https://ai-for-money.psyverse.fun/` (HTTP 200，线上当前 24 条配方，部署时间 2026-12-05)、`vibeearning.psyverse.fun` (HTTP 308 跳转)、`/api/radar` (12 条活跃悬赏)、`/api/unlock` (400 校验正常)、`psyverse.fun/payment.json` (active)；本地已 `npm run build` 同步 `public/`（25 条配方 ID 对齐）且 `npm test` 25/25 全过（待 git push / Vercel 发布上线） | 悬赏雷达实盘捕获 `$150` / `$50` Claude Code Agent/Skill 开源悬赏；本地转化链路新增项目弹窗一键带入 `#checkout-builder-form`，点击与成交统计待接入埋点汇总 | 发布本轮改动至线上 Vercel；下轮验证 `docling-mcp`（MIT 开源 PDF 解析 MCP Server，已验证仓库 HTTP 200）企业文档处理接单方案 |
