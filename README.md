<div align="center">

<h1>Loondrift</h1>

<p><strong>轻量 · 零泄露 · 开箱即用的多端代理分流配置</strong></p>

<p>
  <code>Egern v3.6</code> &nbsp;·&nbsp;
  <code>Bettbox v1.3</code> &nbsp;·&nbsp;
  <code>Loon v1.0.3</code> &nbsp;·&nbsp;
  <code>IP Attribution</code>
</p>

<p>
  <a href="#快速导入">快速导入</a> &nbsp;/&nbsp;
  <a href="#三端对比">三端对比</a> &nbsp;/&nbsp;
  <a href="#egern">Egern</a> &nbsp;/&nbsp;
  <a href="#bettbox">Bettbox</a> &nbsp;/&nbsp;
  <a href="#loon">Loon</a> &nbsp;/&nbsp;
  <a href="#ip-归属地">IP 归属地</a> &nbsp;/&nbsp;
  <a href="#致谢">致谢</a>
</p>

</div>

---

## 快速导入

各端配置独立维护（版本号见各文件首行），复制下方 Raw 地址导入对应客户端即可：

| 客户端 | 文件 | 版本 | 适用形态 | 远程地址 |
| :--- | :--- | :---: | :--- | :--- |
| **Egern** | [`Egern.yaml`](Egern.yaml) | `3.6` | iOS / macOS 完整配置 | `https://raw.githubusercontent.com/amilokane/Loondrift/main/Egern.yaml` |
| **Bettbox** | [`Bettbox.js`](Bettbox.js) | `1.3` | Mihomo 内核 JS 覆写脚本 | `https://raw.githubusercontent.com/amilokane/Loondrift/main/Bettbox.js` |
| **Loon** | [`Loon.conf`](Loon.conf) | `1.0.3` | iOS / macOS 完整配置 | `https://raw.githubusercontent.com/amilokane/Loondrift/main/Loon.conf` |
| **Loon 插件** | [`ip-attribution.plugin`](plugin/ip-attribution.plugin) | — | IP 归属地分流插件 | `https://raw.githubusercontent.com/amilokane/Loondrift/main/plugin/ip-attribution.plugin` |

> [!NOTE]
> - Egern 用户可按需单独导入 [IP 归属地模块](plugin/ip-attribution.yaml)。
> - `Bettbox.js` 已内置防泄露 Fake-IP DNS，使用时请在 Bettbox 设置中关闭 **覆写 DNS**，避免重复覆盖。

---

## 三端对比

| 维度 | Egern (`Egern.yaml`) | Bettbox (`Bettbox.js`) | Loon (`Loon.conf`) |
| :--- | :--- | :--- | :--- |
| **DNS 与防泄露** | Fake-IP + 纯 IP DoH + 拦截 DDR/DoH 探测与全端口 STUN | Fake-IP + 纯 IP DoH + 机场私有 DNS 隔离 + 精准屏蔽代理 QUIC | `hijack-dns` + `disable-stun` + 内置 DNS 防泄露与 HTTPDNS 拦截插件 |
| **智能选路** | `Smart` 与五大地区全链路按站点响应选优 + 倍率权重 | 三档倍率 `Smart` + 双层地区组（自动测速 / 随时手选）+ 跨区中转剥离 | `自动优选` 过滤高倍 + 五大地区 `fallback` + 低/高倍率独立分组 |
| **核心分流** | 25 个可见组，覆盖海外/国内 AI、流媒体、社交与常用直连 | 23 项图形化开关，额外内置 **Game** 与 **Crypto** 专区分流 | 精简实用分组，海外 AI 默认美区、国内 AI 自动直连 |
| **规则与去广告** | Google 采用 `Repcz/EgernRules`，其他服务以 `MultiClientProxyCore` 为主，内置 11 个去广告/增强模块 | 默认二进制 `.mrs` 规则集（可选 CDN 加速 / YAML 回退） | `blackmatrix7` 规则集 + 内置 15 个可莉去广告/增强插件 |

---

## Egern

1. **导入配置**：Egern 首页选择 **从 URL 导入**，填入上方 `Egern.yaml` 地址。
2. **添加订阅**：导入节点订阅，自动归入隐藏的 `Airport` 组并过滤流量、到期、官网等提示条目。
3. **开启 MitM**：在 Egern 生成、安装并在系统信任证书，开启 MitM 以启用去广告与增强模块。

> [!TIP]
> `Smart` 与五大地区组均使用 `smart` 类型，需搭配支持 `smart` 的最新版 Egern（v2.22+）；`AI` 默认走 `United States`、`TikTok` 默认走 `Japan` 以规避香港限制。

| 层级 | 策略组（25 个可见组） | 默认出口 | 说明 |
| :--- | :--- | :---: | :--- |
| **总控** | `Proxy` / `Manual` | `Smart` / 全节点 | 主出口与全量手动选节点，首页置顶 |
| **AI 与开发** | `AI` / `Google` / `GitHub` | `Proxy`（AI 默认 `United States`） | 海外 AI 与锁国区国际站聚合、Google/FCM、开源生态 |
| **流媒体** | `YouTube` / `Netflix` / `Spotify` / `TikTok` | `Proxy`（TikTok 默认 `Japan`） | 音视频流媒体集中分组 |
| **社交通讯** | `Telegram` / `Twitter` / `Discord` / `Meta` | `Proxy` | `Meta` 覆盖 Threads、Facebook、Instagram、WhatsApp |
| **常用直连** | `Apple` / `Microsoft` / `PayPal` | `DIRECT` | 默认直连降延迟与风控，可随时切代理 |
| **节点池** | `Smart` / `United States` / `Hong Kong` / `Japan` / `Singapore` / `Taiwan` / `Other Regions` | 智能选优 / 手动 | `Smart` 与五大地区均内置倍率权重，其余归入 `Other Regions` |
| **兜底开关** | `AdBlock` / `Final` | `REJECT` / `Proxy` | `AdBlock` 控制两组广告规则，选 `DIRECT` 时命中请求直接连接。去广告模块独立启停。`Final` 处理未命中请求。 |

各服务组将默认出口放在首位，其余选项按 `Proxy` → `Manual` → `Smart` → 香港 → 日本 → 美国 → 新加坡 → 台湾 → 其他地区 → `DIRECT` 排列，已置顶的选项只显示一次。

<details>
<summary><strong>Smart 倍率权重与地区识别</strong></summary>

`Smart` 与五大地区组将节点评分乘以倍率系数（**系数越小越优先**），自动排除含「直连 / `DIRECT`」的节点：

| 节点倍率特征 | 系数 | 调度策略 |
| :--- | :---: | :--- |
| `<1x`（含 `0x` 或「低倍」），如 `0.5x`、`x0.8`、`0.2倍`、`0.5` | `0.5` | 优先选用 |
| `1x` 或未标倍率（自动忽略 `v0.8` 等版本号） | `1` | 正常参与 |
| `>1x` 或含「高倍」，如 `1.5x`、`2x`、`倍率:3` | `3` | 降低优先级 |

五大地区自动识别国旗、繁简中英文地名、常见机场三字码（如 `LAX`、`SEA`、`HND`、`SIN`、`TPE`、`KHH`）、台湾 `Hinet` 及中转简称（如 `沪港`、`深日`、`广美`）。

</details>

<details>
<summary><strong>DNS 与 WebRTC 零泄露架构</strong></summary>

默认启用 Fake-IP 与 `hijack_dns: ['*']`，`real_ip_domains` 仅放行局域网、APNs、Captive Portal 探测、NTP、微信/QQ 回环与常见路由器；不强制全局 `block_quic`，沿用 Egern 协议级自适应 QUIC 策略（TCP 协议自动阻断，Hysteria2/TUIC/WireGuard 与直连自动放行）。

| 匹配范围 | 上游 DNS | 路径 |
| :--- | :--- | :---: |
| `_dns.resolver.arpa` / `use-application-dns.net` / `stun.*` / 端口 `3478,5349` | `reject` | `REJECT` |
| `.local` / `.lan` / `.localdomain` / `.home.arpa` / `Lan` | 系统 DNS | 当前网络 |
| 国内 AI / `ChinaMax` / `.cn` / Apple / Microsoft / PayPal | 阿里 & 腾讯纯 IP DoH (`223.5.5.5` / `1.12.12.12`) | `DIRECT` |
| 海外服务 / 锁国区 AI 国际站 (`qwen.ai`、`z.ai` 等) / `stripe` / 测漏站与未知域名 | Cloudflare & Google 纯 IP DoH (`1.1.1.1` / `8.8.8.8`) | 经 `Proxy` |
| 代理节点自身域名 (`proxy_nameservers`) | 阿里 & 腾讯纯 IP DoH (`223.5.5.5` / `1.12.12.12`) | 强制直连 |

</details>

<details>
<summary><strong>内置 11 个模块清单（默认启用 · 24h 自动更新）</strong></summary>

| 分类 | 模块 |
| :--- | :--- |
| **广告净化 (10)** | 去广告合集 (`blockAds`)、微博去广告&净化、哔哩哔哩、百度贴吧、斗鱼直播、闲鱼、淘宝、拼多多、网易云音乐、懂球帝 |
| **功能增强 (1)** | YouTube 增强 |

</details>

---

## Bettbox

面向 **Bettbox（Mihomo 内核）** 深度移植的 JS 覆写脚本，兼容传统 `proxies` 与 `proxy-providers` 两种订阅格式。

1. **导入订阅**：在 Bettbox 中添加机场订阅。
2. **绑定脚本**：将 `Bettbox.js` 远程地址设为该订阅或全局的 **JS 覆写脚本**。
3. **关闭覆写 DNS**：在 Bettbox 设置中关闭「覆写 DNS」，由脚本统一接管防泄露 Fake-IP 与域名嗅探。

> [!TIP]
> 完整适配 **Bettbox v1.18.8+ 图形化开关面板**，导入后可直接可视化开关 17 个分流策略组与 6 项核心设置，无需手动改代码。

| 核心特性 | 说明 |
| :--- | :--- |
| **跨区中转剥离 + 双层地区组** | 自动剔除 `HK->US`、`沪转美`、`香港中转` 等入口前缀按实际落地归组；每地区内嵌隐藏 `<Region> · Auto` 自动测速，兼顾自动选优与随时手选 |
| **三档倍率 Smart** | `<1x`（低倍/公益/免费，2s 严超时自动降级）→ `1x`/未标 → `>1x`/高倍，排除直连与信息条目；空地区自动隐藏 |
| **游戏与加密专区分流** | `Game` 覆盖 Steam/Epic/PlayStation/Xbox/Nintendo（`SteamCN` 与游戏下载直连，优先于 Microsoft）；`Crypto` 默认优先 `Taiwan` 规避美/港/新合规风控 |
| **高性能 MRS + 防泄露 DNS** | 默认启用 MetaCubeX 二进制 `.mrs` 规则集；自动提取订阅私有 DNS 并严格限定在 `proxy-server-nameserver-policy`，零业务 DNS 泄露 |

<details>
<summary><strong>图形化面板开关一览（23 项）</strong></summary>

- **分流策略组（17 项，默认全开）**：`AI`、`YouTube`、`TikTok`、`Telegram`、`Discord`、`Twitter`、`Meta`、`Netflix`、`Spotify`、`Google`、`GitHub`、`Game`、`Crypto`、`Apple`、`Microsoft`、`PayPal`、`AdBlock`（支持 `REJECT` / `REJECT-DROP` / `PASS`）
- **其他设置（6 项）**：

| 开关项 | 默认 | 作用 |
| :--- | :---: | :--- |
| `生成地区自动选择组` | `true` | 各地区组内嵌隐藏自动测速组（主力地区默认自动，`Other Regions` 默认手选） |
| `屏蔽代理QUIC流量` | `true` | 精准仅拦截非国内目标的 UDP 443，不伤国内直连 HTTP/3 |
| `使用MRS规则集` | `true` | 优先加载 MetaCubeX 二进制 `.mrs`；关闭则切回 `MultiClientProxyCore` YAML |
| `启用CDN加速规则集` | `false` | 经 `fastly.jsdelivr.net` 拉取规则集与图标，改善国内首次冷启动超时 |
| `保留机场私有DNS` | `true` | 仅将订阅私有 DNS 写入 `proxy-server-nameserver-policy` 解析节点域名 |
| `启用IPv6` | `false` | 控制 IPv6 路由、DNS 解析与 `fake-ip-range6` |

</details>

<details>
<summary><strong>场景默认出口与 DNS 细节</strong></summary>

- **场景避风控**：`AI` 默认优先 `United States → Japan → Singapore → Taiwan`（避开香港）；`TikTok` 默认优先 `Japan`（缺省顺延 台/新/美）；`Crypto` 默认优先 `Taiwan → Japan → Other Regions`（避开美/港/新）。
- **DNS 与嗅探**：开启 `respect-rules: true`、`direct-nameserver-follow-policy: true`、`unified-delay`、`tcp-concurrent` 与 `global-client-fingerprint: chrome`；顶层 IP-CIDR 固定 `1.1.1.1`/`8.8.8.8` 走 `Proxy`、`223.5.5.5`/`1.12.12.12` 直连；Sniffer 顶层 `override-destination: false` 不破坏本地 hosts 与优选 IP。

</details>

---

## Loon

1. **导入配置**：在 Loon 中打开 **配置 → 从 URL 导入**，填入上方 `Loon.conf` 地址。
2. **添加订阅**：导入节点订阅，在「默认代理」中选择可用节点或策略组，切换为 **规则模式**。

> [!TIP]
> 从旧版更新时请 **关闭「全覆盖更新」** 以保留本地订阅、节点与证书；更新后刷新远程规则与插件即可。

| 核心策略组 | 默认行为 |
| :--- | :--- |
| **默认代理** | Google、YouTube、GitHub、Telegram、Meta、Twitter、TikTok、Netflix、Spotify、PayPal 默认跟随此组 |
| **AI** | 海外 AI 默认走「美国」；DeepSeek、豆包等国内 AI 按规则直连 |
| **Apple / Microsoft** | 默认直连，可按需在组内切代理 |
| **AdBlock / 漏网之鱼** | 域名广告默认 `REJECT`，未命中规则默认走「默认代理」 |

<details>
<summary><strong>Loon 选路、内置插件与 STUN 排查</strong></summary>

- **地区与倍率**：港/日/美/新/台采用 `fallback` 故障转移，其余归入「其他节点」；「自动优选」(`url-test`) 自动排除高倍节点，另提供「手动选择」「低倍率节点」「高倍率节点」。
- **内置 15 个可莉插件**：涵盖广告平台拦截、HTTPDNS 拦截、DNS 防泄露、节点检测、B 站/YouTube/微博/闲鱼/淘宝/拼多多/斗鱼/网易云去广告、Spotify 歌词增强与 Apple 天气增强（HTTPS 重写需在系统安装并信任 Loon 证书）。
- **语音 / 联机异常**：配置默认启用 `disable-stun = true`；如通话或游戏联机异常，改为 `false` 即可。

</details>

---

## IP 归属地

覆盖微博、哔哩哔哩、知乎、抖音、小红书、微信、网易云音乐等 30+ 常见 App，基于 [SunsetMkt/anti-ip-attribution](https://github.com/SunsetMkt/anti-ip-attribution) 转换并补充广告、HTTPDNS 与 STUN 防泄露拦截：

| 客户端 | 规则数 | 独立导入地址 | 说明 |
| :--- | :---: | :--- | :--- |
| **Egern** | 269 条（186 代理 / 28 直连 / 55 拒绝） | `https://raw.githubusercontent.com/amilokane/Loondrift/main/plugin/ip-attribution.yaml` | 按需单独导入，默认 `PROXY: Proxy` |
| **Loon** | 242 条 | `https://raw.githubusercontent.com/amilokane/Loondrift/main/plugin/ip-attribution.plugin` | 单独导入并将 `PROXY` 绑定至目标策略组 |

---

## 致谢

| 用途 | 上游项目 |
| :--- | :--- |
| **Egern / Bettbox 规则** | [Valiumlove/MultiClientProxyCore](https://github.com/Valiumlove/MultiClientProxyCore)（[Lanxu Space](https://lanxu-space.pages.dev/)） / [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) / [Repcz/EgernRules](https://github.com/Repcz/EgernRules) |
| **Loon 规则** | [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Loon) |
| **AI & 广告补充** | [VPSDance/ai-proxy-rules](https://github.com/VPSDance/ai-proxy-rules) / [RiverFlowsInUUU/RFU-Rules](https://github.com/RiverFlowsInUUU/RFU-Rules) |
| **模块与插件** | [Egern Hub](https://egern.pages.dev/) / [IBL3ND/module](https://github.com/IBL3ND/module) / [可莉插件中心](https://hub.kelee.one/) |
| **IP 归属地 & 图标** | [SunsetMkt/anti-ip-attribution](https://github.com/SunsetMkt/anti-ip-attribution) / [AIsouler/MyClash](https://github.com/AIsouler/MyClash) / [Koolson/Qure](https://github.com/Koolson/Qure) |

---

<div align="center">
<sub><code>plugin/</code> 目录下规则遵循上游 <a href="plugin/LICENSE">GPL-3.0</a> 协议 &nbsp;|&nbsp; 版本规则：每次更新小数位 +1，满 10 进位</sub>
</div>
