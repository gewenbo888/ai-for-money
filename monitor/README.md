# 搜索与推荐监测

Node 22 下在仓库根目录执行 `npm run build && npm run monitor`，访问 http://127.0.0.1:4391/monitor 。使用同一端口的首页产生本地测试数据。测试数据只在内存中，重启后清空。静态站构建不包含看板、密钥或快照。

## 站长数据

先在各站长平台核实账户对规范域名的权限。授权和站点验证是两个独立步骤。环境变量放入根目录的 .env.monitor，限制为当前用户可读。不要把文件放进 public。

* Google Search Console 使用已启用 Search Console API 的 OAuth Web 客户端，回调为 http://127.0.0.1:4391/google/callback 。填写 GSC_CLIENT_ID 和 GSC_CLIENT_SECRET，重启后通过看板授权 webmasters.readonly。也可以使用已有 GSC_ACCESS_TOKEN。默认资源是 https://ai-for-money.psyverse.fun/ ，若授权的是域名资源，设置 GSC_SITE=sc-domain:psyverse.fun。令牌在 .monitor/google-refresh。
* Bing Webmaster Tools 使用账户设置中的 API 密钥 BING_WEBMASTER_KEY 和已验证站点 BING_SITE。GetPageStats 仅覆盖返回的热门页面，不能与 Google 28 天口径直接相加。GetUrlInfo 的发现、抓取和 IsPage 字段不等于当前收录。可将站长平台逐页确认的结果放入 .monitor/bing-index.json，格式为 {"date":"YYYY-MM-DD","urls":{"https://ai-for-money.psyverse.fun/en/":true}}。只写明确核验的 URL，false 代表已确认未收录，省略未知项。
* 每次执行 npm run monitor:sync 发起只读同步。快照按提供方保存在 .monitor，页面刷新只读本地快照。同步失败请检查命令输出和快照日期。未返回的行不视为零。历史导出和密钥不要提交到 Git。

## 站内转化

以当前标签页的首次公开落地页和来源作为维度。显式 utm_source 高于外部 Referrer。来源标签可伪造，隐私保护也可能隐藏来源，统计不能代表模型引用量。重开旧项目不触发创建。直接进入编辑器且没有已识别落地页的访问不参与这个漏斗。访客开启 DNT 或 GPC 时跳过新漏斗。现有全站统计与本漏斗独立，不叠加。

正式数据默认关闭。后续启用需要在目标 Supabase 执行 database/002-traffic.sql，并在站点服务端与本地只读看板环境配置 AFM_TRAFFIC_ENABLED=true 和平台数据库连接。服务端密钥不得发送给浏览器。正式启用前应设定数据保留期限、定期删除过期行，配置入口限流并核对隐私披露。当前看板只统计最近 28 天收到的事件，按访问 ID 取最高阶段，窗口边缘的跨期访问可能计入两个窗口。
