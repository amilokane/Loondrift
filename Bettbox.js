// Loondrift for Bettbox · 1.3 · amilokane
// 版本规则：每次更新小数位加 1，满 10 进位（1.9 之后是 2.0）。
// 基于 Loondrift for Egern 3.1 移植并针对 Bettbox (Mihomo 内核) 深度适配。
// 用法：在 Bettbox 中导入机场订阅后，将本脚本设为该订阅（或全局）的 JS 覆写脚本。
// 注意：本脚本已内置防泄露 Fake-IP DNS 配置，使用时建议关闭 Bettbox 设置中的「覆写 DNS」，避免重复覆盖。

// 适配 Bettbox 图形化开关面板（v1.18.8+）
// policyGroupOptions 声明归入「策略组」分类的开关；其余开关自动归入「⚙️ 其他设置」。
const Compatible_With_Bettbox = {
  ruleOptionsEnable: true,
  policyGroupOptions: [
    'AI',
    'YouTube',
    'TikTok',
    'Telegram',
    'Discord',
    'Twitter',
    'Meta',
    'Netflix',
    'Spotify',
    'Google',
    'GitHub',
    'Game',
    'Crypto',
    'Apple',
    'Microsoft',
    'PayPal',
    'AdBlock',
  ],
};

// Bettbox 图形化开关项（必须保持纯布尔值，便于客户端解析）
const ruleOptionsEnable = {
  // 分流策略组开关
  AI: true, // 国外 AI（OpenAI / Claude / Gemini / Copilot 等，默认避开香港）
  YouTube: true, // YouTube
  TikTok: true, // TikTok（默认优先日本）
  Telegram: true, // Telegram
  Discord: true, // Discord
  Twitter: true, // Twitter / X
  Meta: true, // Meta（Threads / Facebook / Instagram / WhatsApp）
  Netflix: true, // Netflix
  Spotify: true, // Spotify
  Google: true, // Google 与 GoogleFCM
  GitHub: true, // GitHub
  Game: true, // 游戏平台（Steam / Epic / PlayStation / Xbox / Nintendo / GlobalGame）
  Crypto: true, // 加密货币与交易所（Binance / OKX / Bybit / Bitget / Gate 等，默认优先台湾避开美/港/新风控）
  Apple: true, // Apple（默认直连）
  Microsoft: true, // Microsoft（默认直连）
  PayPal: true, // PayPal（默认直连）
  AdBlock: true, // 广告拦截（REJECT / REJECT-DROP / PASS）

  // 其他设置开关
  生成地区自动选择组: true, // 各地区组内嵌隐藏自动测速组，既能自动选最快节点又能随时手选单节点
  屏蔽代理QUIC流量: true, // 仅屏蔽非国内目标的 UDP 443，不伤国内直连 HTTP/3
  使用MRS规则集: true, // 开启后优先使用 MetaCubeX 二进制 .mrs（覆盖基础集与主流分流集，关闭则切回纯 classical YAML）
  启用CDN加速规则集: false, // 开启后通过 fastly.jsdelivr.net 拉取规则集与图标，改善国内首次冷启动超时
  保留机场私有DNS: true, // 仅对机场节点自身 server 域名写入 proxy-server-nameserver-policy，零业务 DNS 泄露
  启用IPv6: false, // 是否启用 IPv6 路由与 DNS 解析
};

// 非布尔参数配置（测速、超时与缓存周期）
const SETTINGS = {
  testUrl: 'https://cp.cloudflare.com/generate_204',
  testInterval: 600,
  testTimeout: 5000,
  lowTierTimeout: 2000, // Smart 低倍率档位更严超时：过卡的低倍节点自动降级到普通档位
  testTolerance: 50,
  maxFailedTimes: 3,
  expectedStatus: 204,
  ruleInterval: 86400,
};

// ================================
// 规则源与图标地址
// ================================

function githubRawUrl(owner, repo, branch, filePath) {
  if (ruleOptionsEnable.启用CDN加速规则集) {
    return `https://fastly.jsdelivr.net/gh/${owner}/${repo}@${branch}/${filePath}`;
  }
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}

function getIcons() {
  const icon = (name) => githubRawUrl('AIsouler', 'MyClash', 'main', `Icons/png/${name}`);
  return {
    Proxy: icon('Proxy.png'),
    Manual: icon('Static.png'),
    Smart: icon('Auto.png'),
    AI: icon('OpenAI.png'),
    YouTube: icon('YouTube.png'),
    TikTok: icon('TikTok.png'),
    Telegram: icon('Telegram.png'),
    Discord: 'https://icons.jennie.win/apps/Discord.png',
    Twitter: icon('Twitter.png'),
    Meta: icon('Meta.png'),
    Netflix: icon('Netflix.png'),
    Spotify: icon('Spotify.png'),
    Google: icon('Google.png'),
    GitHub: icon('GitHub.png'),
    Game: githubRawUrl('Koolson', 'Qure', 'master', 'IconSet/Color/Game.png'),
    Crypto: githubRawUrl('Koolson', 'Qure', 'master', 'IconSet/Color/Cryptocurrency.png'),
    Apple: icon('Apple.png'),
    Microsoft: icon('Microsoft.png'),
    PayPal: icon('PayPal.png'),
    AdBlock: icon('AdBlock.png'),
    Final: icon('Stack.png'),
    'Hong Kong': icon('HongKong.png'),
    Japan: icon('Japan.png'),
    'United States': icon('America.png'),
    Singapore: icon('Singapore.png'),
    Taiwan: icon('Taiwan.png'),
    'Other Regions': icon('WorldMap.png'),
  };
}

const CN_DOH = [
  'https://223.5.5.5/dns-query',
  'https://1.12.12.12/dns-query',
];

const PUBLIC_DOH = [
  'https://1.1.1.1/dns-query',
  'https://8.8.8.8/dns-query',
];

// ================================
// 节点清洗、倍率分级与地区匹配
// （零后顾正则写法，兼容 QuickJS / V8 / JSC / Goja）
// ================================

// 剥离机场可能插入节点名的无语义零宽/不可见干扰字符（保留 ZWNJ/ZWJ 与 emoji 变体选择符）
const INVISIBLE_CHARS_RE = /[\u00AD\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u115F\u1160\u3164\uFFA0]/g;

const INFO_KEYWORD_RE =
  /剩余|到期|过期|有效期|重置|下次刷新|套餐|订阅|续费|邀请|返利|优惠码|公告|通知|官网|官方网站|网址|发布页|备用地址|防失联|群组|频道|交流群|(?:TG|Telegram)\s*群|失联|维护|故障|客服|工单|更新客户端|客户端更新|https?:\/\/|(?:已用|可用|总计|总额)\s*[:：]?\s*\d+(?:\.\d+)?\s*(?:[KMGT]?i?B|[GMT])\b|\b(?:traffic|remaining\s+(?:traffic|data)|used\s+(?:traffic|data)|expir(?:e|es|ed|y|ation)|reset)\b/i;

const DIRECT_NODE_RE = /直连|DIRECT/i;
const HIGH_MULT_WORD_RE = /高倍/i;
const LOW_MULT_WORD_RE = /低倍|公益|免费/i;

// 跨区中转/入口剥离正则：优先按实际落地出口地区归组，避免 HK->US / SIN-UK 等节点串组
const TRANSIT_ARROW_RE =
  /(?:(?:\uD83C[\uDDE6-\uDDFF]){2}|香港|日本|美国|美國|新加坡|狮城|獅城|台湾|台灣|臺灣|中国|中國|大陆|大陸|韩国|韓國|英国|英國|德国|德國|[沪深广京杭莞苏粤港日美新台韩英德法俄澳加]|[a-z]{2,4}\d*)\s*(?:-->|->|==>|=>|→|⇒|➔|➜|▶|▸)\s*/gi;
const TRANSIT_CN_TURN_MAP = { 港: '香港', 日: '日本', 美: '美国', 新: '新加坡', 台: '台湾' };
const TRANSIT_CN_TURN_RE =
  /(?:香港|日本|美国|美國|新加坡|狮城|獅城|台湾|台灣|臺灣|[沪深广京杭莞苏粤港日美新台])转(香港|日本|美国|美國|新加坡|狮城|獅城|台湾|台灣|臺灣|[港日美新台韩英德法俄澳加])/g;
const TRANSIT_ROLE_RE =
  /(?:香港|日本|美国|美國|新加坡|狮城|獅城|台湾|台灣|臺灣|HKG?|JPN?|USA?|SGP?|SIN|TWN?|TPE)\s*(?:中转|中轉|中继|中繼|转发|轉發|入口|前置)/gi;
const TRANSIT_CODE_PAIR_RE =
  /(^|[^a-z])(HKG?|JPN?|NRT|TYO|OSA|KIX|SGP?|SIN|USA?|LAX|SJC|SFO|TWN?|TPE|CHN|CN|SH|GZ|SZ|BJ)\s*[-_~]\s*(HKG?|MAC|MO|TWN?|TPE|JPN?|TYO|NRT|OSA|KIX|SGP?|SIN|USA?|LAX|SJC|SFO|JFK|ORD|SEA|UK|GBR|LON|DEU?|FRA|FR|PAR|KOR|KR|ICN|SEL|AUS?|SYD|MEL|CAN|CA|YVR|YYZ|RUS?|MOW|NLD?|AMS|TUR?|IST|IND?|BOM|BRA?|ARG?|MYS?|KUL|THA?|BKK|VNM?|SGN|HAN|PHL?|MNL|IDN?|CGK|ITA?|MIL|ESP?|MAD|SWE?|STO|CHE?|ZRH|AUT?|VIE|IRL?|DUB|ARE?|DXB|ZAF?)(?=[^a-z]|$)/gi;

const REGIONS = [
  {
    name: 'Hong Kong',
    re: /🇭🇰|香港|[沪深广京杭莞苏粤]港|(?:^|[^a-z])(?:HKG?|hong\s*kong)(?:[^a-z]|$)/i,
    re2: '(?i)(🇭🇰|香港|[沪深广京杭莞苏粤]港|(?:^|[^a-z])(?:HKG?|hong\\s*kong)(?:[^a-z]|$))',
  },
  {
    name: 'Japan',
    re: /🇯🇵|日本|東京|东京|大阪|京都|[沪深广京杭莞苏粤]日|(?:^|[^a-z])(?:JPN?|japan|tokyo|osaka|kyoto|NRT|HND|KIX|FUK|NGO|OSA|CTS|SDJ|OKA)(?:[^a-z]|$)/i,
    re2: '(?i)(🇯🇵|日本|東京|东京|大阪|京都|[沪深广京杭莞苏粤]日|(?:^|[^a-z])(?:JPN?|japan|tokyo|osaka|kyoto|NRT|HND|KIX|FUK|NGO|OSA|CTS|SDJ|OKA)(?:[^a-z]|$))',
  },
  {
    name: 'United States',
    re: /🇺🇸|美国|美國|美西|美东|美東|[沪深广京杭莞苏粤]美|纽约|紐約|洛杉矶|洛杉磯|旧金山|舊金山|芝加哥|休斯顿|休斯頓|迈阿密|邁阿密|西雅图|西雅圖|波士顿|波士頓|华盛顿|華盛頓|拉斯维加斯|拉斯維加斯|圣何塞|聖何塞|圣地亚哥|聖地亞哥|(?:^|[^a-z])(?:USA?|united\s*states|los\s*angeles|new\s*york|san\s*francisco|chicago|houston|miami|seattle|boston|washington|las\s*vegas|san\s*jose|san\s*diego|denver|LAX|SJC|SFO|ORD|JFK|DFW|IAD|PHX|ATL|BOS|MIA|EWR|LGA|IAH|HOU|OAK|SNA|PDX|DAL|SLC|MSP)(?:[^a-z]|$)/i,
    re2: '(?i)(🇺🇸|美国|美國|美西|美东|美東|[沪深广京杭莞苏粤]美|纽约|紐約|洛杉矶|洛杉磯|旧金山|舊金山|芝加哥|休斯顿|休斯頓|迈阿密|邁阿密|西雅图|西雅圖|波士顿|波士頓|华盛顿|華盛頓|拉斯维加斯|拉斯維加斯|圣何塞|聖何塞|圣地亚哥|聖地亞哥|(?:^|[^a-z])(?:USA?|united\\s*states|los\\s*angeles|new\\s*york|san\\s*francisco|chicago|houston|miami|seattle|boston|washington|las\\s*vegas|san\\s*jose|san\\s*diego|denver|LAX|SJC|SFO|ORD|JFK|DFW|IAD|PHX|ATL|BOS|MIA|EWR|LGA|IAH|HOU|OAK|SNA|PDX|DAL|SLC|MSP)(?:[^a-z]|$))',
  },
  {
    name: 'Singapore',
    re: /🇸🇬|新加坡|狮城|獅城|[沪深广京杭莞苏粤]新|(?:^|[^a-z])(?:SGP?|SIN|singapore)(?:[^a-z]|$)/i,
    re2: '(?i)(🇸🇬|新加坡|狮城|獅城|[沪深广京杭莞苏粤]新|(?:^|[^a-z])(?:SGP?|SIN|singapore)(?:[^a-z]|$))',
  },
  {
    name: 'Taiwan',
    re: /🇹🇼|台湾|台灣|臺灣|台北|臺北|高雄|[沪深广京杭莞苏粤]台|(?:^|[^a-z])(?:TWN?|TPE|taiwan)(?:[^a-z]|$)/i,
    re2: '(?i)(🇹🇼|台湾|台灣|臺灣|台北|臺北|高雄|[沪深广京杭莞苏粤]台|(?:^|[^a-z])(?:TWN?|TPE|taiwan)(?:[^a-z]|$))',
  },
];

// Go RE2 安全的机场信息条目与高倍率节点排除正则（用于 proxy-providers 模式）
const RE2_INFO_EXCLUDE =
  '(?i)(剩余|到期|过期|有效期|重置|下次刷新|套餐|订阅|续费|邀请|返利|优惠码|公告|通知|官网|官方网站|网址|发布页|备用地址|防失联|群组|频道|交流群|(?:TG|Telegram)\\s*群|失联|维护|故障|客服|工单|更新客户端|客户端更新|https?://|(?:已用|可用|总计|总额)\\s*[:：]?\\s*\\d+(?:\\.\\d+)?\\s*(?:[KMGT]?i?B|[GMT])\\b|流量\\s*[:：]|流量\\s*\\d+(?:\\.\\d+)?\\s*(?:[KMGT]?i?B|[GMT])\\b|\\b(?:traffic|remaining\\s+(?:traffic|data)|used\\s+(?:traffic|data)|expir(?:e|es|ed|y|ation)|reset)\\b)';

const MULT_WORD_MODIFIER_RE = /[低高超零免无無原单單双雙多全准準通正常]$/;

const RE2_HIGH_MULT =
  '(?i)(高倍|(?:^|[^a-z0-9.])(?:[x*×✕✖⨯⨉]\\s*|倍率\\s*[:：]\\s*)(?:(?:[2-9]\\d*|1\\d+)(?:\\.\\d+)?|1\\.0*[1-9]\\d*)(?:[^a-z0-9.]|$)|(?:^|[^a-z0-9.低高超零免无無原单單双雙多全准準通正常])倍率\\s+(?:(?:[2-9]\\d*|1\\d+)(?:\\.\\d+)?|1\\.0*[1-9]\\d*)(?:[^a-z0-9.]|$)|(?:^|[^0-9.])(?:(?:[2-9]\\d*|1\\d+)(?:\\.\\d+)?|1\\.0*[1-9]\\d*)\\s*(?:[x*×✕✖⨯⨉]|倍率?)(?:[^a-z0-9.:：]|$))';

function toMatchableName(name) {
  return typeof name === 'string' ? name.replace(INVISIBLE_CHARS_RE, '') : '';
}

function toRegionMatchableName(rawName) {
  let s = toMatchableName(rawName);
  if (!s) return '';
  let prev;
  do {
    prev = s;
    s = s.replace(TRANSIT_ARROW_RE, ' ');
  } while (s !== prev);
  s = s.replace(TRANSIT_CN_TURN_RE, (_, dest) => ` ${TRANSIT_CN_TURN_MAP[dest] || dest}`);
  s = s.replace(TRANSIT_ROLE_RE, ' ');
  s = s.replace(TRANSIT_CODE_PAIR_RE, '$1$3');
  return s;
}

function isInfoNode(rawName) {
  const name = toMatchableName(rawName);
  if (!name) return true;
  if (INFO_KEYWORD_RE.test(name)) return true;

  // 排除「流量: 100G / 流量 50GB」，但保留「大流量 2x / 流量 0.5倍」
  const trafficRe = /流量\s*(?:([:：])|(\d+(?:\.\d+)?)\s*(倍|[x*×✕✖⨯⨉])?)/gi;
  let match;
  while ((match = trafficRe.exec(name)) !== null) {
    if (match[1]) return true;
    if (match[2] && !match[3]) return true;
  }
  return false;
}

function isWordOrDot(ch) {
  return !!ch && /[a-z\d.]/i.test(ch);
}

function isDigitOrDot(ch) {
  return !!ch && /[\d.]/.test(ch);
}

/**
 * 解析节点倍率档位：
 * - 'low'    : 低于 1 倍（含 0 倍，以及独立 0.5 等旧命名；忽略 v0.8 等版本号）
 * - 'normal' : 1 倍或未标注倍率
 * - 'high'   : 高于 1 倍或名称含「高倍」
 */
function getMultiplierTier(rawName) {
  const name = toMatchableName(rawName);
  if (!name) return 'normal';
  if (HIGH_MULT_WORD_RE.test(name)) return 'high';

  const explicitValues = [];
  const consumedRanges = [];

  // 1) 前缀倍率：x0.5 / ×2 / 倍率:0.5 / 倍率 1.5（排除「低倍率 01 / 标准倍率 02」等节点序号）
  const prefixRe = /(?:([x*×✕✖⨯⨉])|倍率(\s*[:：])?)\s*(0(?:\.\d+)?|[1-9]\d*(?:\.\d+)?)/gi;
  let m;
  while ((m = prefixRe.exec(name)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const prev = start > 0 ? name[start - 1] : '';
    const next = end < name.length ? name[end] : '';
    if (isWordOrDot(prev) || isWordOrDot(next)) continue;
    if (!m[1] && !m[2] && MULT_WORD_MODIFIER_RE.test(prev)) continue;

    const val = parseFloat(m[3]);
    if (!isNaN(val)) {
      explicitValues.push(val);
      consumedRanges.push([start, end]);
    }
  }

  // 2) 后缀倍率：0.5x / 2倍 / 1.5倍率 / 0x
  const suffixRe = /(\d+(?:\.\d+)?)\s*(?:([x*×✕✖⨯⨉])|(倍率)|(倍))/gi;
  while ((m = suffixRe.exec(name)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const prev = start > 0 ? name[start - 1] : '';
    const next = end < name.length ? name[end] : '';
    if (isDigitOrDot(prev) || isWordOrDot(next)) continue;

    const tail = name.slice(end);
    if (m[3] && /^\s*[:：]/.test(tail)) continue;

    let overlapsPrefix = false;
    for (let i = 0; i < consumedRanges.length; i++) {
      if (start < consumedRanges[i][1] && end > consumedRanges[i][0]) {
        overlapsPrefix = true;
        break;
      }
    }
    if (overlapsPrefix) continue;

    const val = parseFloat(m[1]);
    if (!isNaN(val)) {
      explicitValues.push(val);
    }
  }

  if (explicitValues.length > 0) {
    if (explicitValues.some((v) => v > 1)) return 'high';
    if (explicitValues.some((v) => v < 1)) return 'low';
    return 'normal';
  }

  // 3) 兼容旧命名的独立小数（如「香港 0.5」「日本 [0.2]」），自动忽略「v0.8」「0.5ms」等
  const bareLowRe = /0\.\d*[1-9]\d*/g;
  while ((m = bareLowRe.exec(name)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const prev = start > 0 ? name[start - 1] : '';
    const next = end < name.length ? name[end] : '';
    if (isWordOrDot(prev) || isWordOrDot(next)) continue;
    return 'low';
  }

  if (LOW_MULT_WORD_RE.test(name)) return 'low';

  return 'normal';
}

function unique(arr) {
  const seen = {};
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (item && !seen[item]) {
      seen[item] = true;
      out.push(item);
    }
  }
  return out;
}

// ================================
// 策略组构建（双层地区组：自动测速 + 随时手选）
// ================================

function buildSelectBase() {
  return {
    type: 'select',
    'empty-fallback': 'REJECT',
  };
}

function buildUrlTestOptions(customTimeout) {
  return {
    type: 'url-test',
    url: SETTINGS.testUrl,
    interval: SETTINGS.testInterval,
    timeout: customTimeout || SETTINGS.testTimeout,
    tolerance: SETTINGS.testTolerance,
    'max-failed-times': SETTINGS.maxFailedTimes,
    'expected-status': SETTINGS.expectedStatus,
    'exclude-type': 'DIRECT|REJECT|PASS',
    'empty-fallback': 'REJECT',
    lazy: true,
  };
}

function buildFallbackOptions(customLazy) {
  return {
    type: 'fallback',
    url: SETTINGS.testUrl,
    interval: SETTINGS.testInterval,
    timeout: SETTINGS.testTimeout,
    'max-failed-times': SETTINGS.maxFailedTimes,
    'expected-status': SETTINGS.expectedStatus,
    'exclude-type': 'DIRECT|REJECT|PASS',
    'empty-fallback': 'REJECT',
    lazy: typeof customLazy === 'boolean' ? customLazy : true,
  };
}

/**
 * 构建单个地区组：
 * - 开启「生成地区自动选择组」且节点数 > 1 时，生成可见 select + 隐藏 url-test（<Region> · Auto）
 * - autoFirst = true（五大主力地区）：默认选 <Region> · Auto（开箱即自动测速，展开可随时手选单节点）
 * - autoFirst = false（Other Regions）：默认手选具体国家节点，末尾仍保留自动测速入口
 */
function createDualRegionGroup(name, icon, nodes, autoFirst) {
  const autoEnabled = ruleOptionsEnable.生成地区自动选择组 && nodes.length > 1;
  if (!autoEnabled) {
    return {
      visible: Object.assign(buildSelectBase(), {
        name,
        proxies: nodes,
        icon,
      }),
      hidden: null,
    };
  }

  const autoName = `${name} · Auto`;
  return {
    visible: Object.assign(buildSelectBase(), {
      name,
      proxies: autoFirst ? [autoName].concat(nodes) : nodes.concat([autoName]),
      icon,
    }),
    hidden: Object.assign(buildUrlTestOptions(), {
      name: autoName,
      hidden: true,
      proxies: nodes,
    }),
  };
}

function buildProxyGroups(config, icons) {
  const rawProxies = Array.isArray(config.proxies) ? config.proxies : [];
  const hasProviders =
    config['proxy-providers'] &&
    typeof config['proxy-providers'] === 'object' &&
    Object.keys(config['proxy-providers']).length > 0;

  if (hasProviders) {
    return buildProviderBasedGroups(icons);
  }

  // 过滤掉内置伪节点（direct / reject / rematch）并去重
  const allNames = unique(
    rawProxies
      .filter((p) => {
        if (!p || typeof p.name !== 'string' || !p.name) return false;
        const type = String(p.type || '').toLowerCase();
        return type !== 'direct' && type !== 'reject' && type !== 'rematch';
      })
      .map((p) => p.name)
  );

  if (allNames.length === 0) {
    return null;
  }

  let cleanedNames = allNames.filter((name) => !isInfoNode(name));
  if (cleanedNames.length === 0) {
    cleanedNames = allNames;
  }

  // 1) 地区双层分组（自动剔除空地区，不含家宽组）
  const regionVisibleGroups = [];
  const hiddenGroups = [];
  const matchedRegionSet = {};

  for (let i = 0; i < REGIONS.length; i++) {
    const region = REGIONS[i];
    const matched = cleanedNames.filter((name) => region.re.test(toRegionMatchableName(name)));
    if (matched.length > 0) {
      for (let j = 0; j < matched.length; j++) {
        matchedRegionSet[matched[j]] = true;
      }
      const pair = createDualRegionGroup(region.name, icons[region.name], matched, true);
      regionVisibleGroups.push(pair.visible);
      if (pair.hidden) hiddenGroups.push(pair.hidden);
    }
  }

  const otherNodes = cleanedNames.filter((name) => !matchedRegionSet[name]);
  if (otherNodes.length > 0) {
    const otherPair = createDualRegionGroup('Other Regions', icons['Other Regions'], otherNodes, false);
    regionVisibleGroups.push(otherPair.visible);
    if (otherPair.hidden) hiddenGroups.push(otherPair.hidden);
  }

  const activeRegionNames = regionVisibleGroups.map((g) => g.name);

  // 2) Smart 倍率优先级选路（<1x 优先，1x/未标次之，>1x/高倍垫底；排除含「直连 / DIRECT」节点）
  let smartPool = cleanedNames.filter((name) => !DIRECT_NODE_RE.test(toMatchableName(name)));
  if (smartPool.length === 0) {
    smartPool = cleanedNames;
  }

  const lowNodes = [];
  const normalNodes = [];
  const highNodes = [];

  for (let i = 0; i < smartPool.length; i++) {
    const nodeName = smartPool[i];
    const tier = getMultiplierTier(nodeName);
    if (tier === 'low') {
      lowNodes.push(nodeName);
    } else if (tier === 'high') {
      highNodes.push(nodeName);
    } else {
      normalNodes.push(nodeName);
    }
  }

  const tierDefs = [
    { name: 'Smart · Low', nodes: lowNodes, timeout: SETTINGS.lowTierTimeout },
    { name: 'Smart · Normal', nodes: normalNodes, timeout: SETTINGS.testTimeout },
    { name: 'Smart · High', nodes: highNodes, timeout: SETTINGS.testTimeout },
  ].filter((t) => t.nodes.length > 0);

  let smartGroup;
  if (tierDefs.length === 1) {
    smartGroup = Object.assign(buildUrlTestOptions(), {
      name: 'Smart',
      proxies: tierDefs[0].nodes,
      icon: icons.Smart,
    });
  } else {
    for (let i = 0; i < tierDefs.length; i++) {
      hiddenGroups.push(
        Object.assign(buildUrlTestOptions(tierDefs[i].timeout), {
          name: tierDefs[i].name,
          hidden: true,
          proxies: tierDefs[i].nodes,
        })
      );
    }
    smartGroup = Object.assign(buildFallbackOptions(), {
      name: 'Smart',
      proxies: tierDefs.map((t) => t.name),
      icon: icons.Smart,
    });
  }

  const manualGroup = Object.assign(buildSelectBase(), {
    name: 'Manual',
    proxies: cleanedNames,
    icon: icons.Manual,
  });

  return assembleAllGroups({
    icons,
    activeRegionNames,
    manualGroup,
    smartGroup,
    regionGroups: regionVisibleGroups,
    hiddenGroups,
  });
}

// proxy-providers 订阅模式（Go RE2 安全 + 双层地区组 + 防高倍与缺地区黑洞保护）
function buildProviderBasedGroups(icons) {
  const regionRe2Map = {};
  for (let i = 0; i < REGIONS.length; i++) {
    regionRe2Map[REGIONS[i].name] = REGIONS[i].re2;
  }
  const allMainRegionsRe2 = REGIONS.map((r) => r.re2).join('|');
  const activeRegionNames = REGIONS.map((r) => r.name).concat(['Other Regions']);
  const autoEnabled = ruleOptionsEnable.生成地区自动选择组;
  const baseSmartExclude = `${RE2_INFO_EXCLUDE}|(?i)(直连|DIRECT)`;
  const nonHighSmartExclude = `${baseSmartExclude}|${RE2_HIGH_MULT}`;

  const manualGroup = Object.assign(buildSelectBase(), {
    name: 'Manual',
    'include-all': true,
    'exclude-filter': RE2_INFO_EXCLUDE,
    icon: icons.Manual,
  });

  const hiddenGroups = [
    Object.assign(buildUrlTestOptions(), {
      name: 'Smart · Normal',
      hidden: true,
      'include-all': true,
      'exclude-filter': nonHighSmartExclude,
    }),
    Object.assign(buildUrlTestOptions(), {
      name: 'Smart · All',
      hidden: true,
      'include-all': true,
      'exclude-filter': baseSmartExclude,
    }),
  ];

  // 非懒加载 fallback：常规 <=1x 节点优先，仅在订阅全为高倍节点时自动回退到 Smart · All
  const smartGroup = Object.assign(buildFallbackOptions(false), {
    name: 'Smart',
    proxies: ['Smart · Normal', 'Smart · All'],
    icon: icons.Smart,
  });

  const regionVisibleGroups = [];

  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const autoName = `${r.name} · Auto`;
    const visible = Object.assign(buildSelectBase(), {
      name: r.name,
      'include-all': true,
      filter: r.re2,
      'exclude-filter': RE2_INFO_EXCLUDE,
      icon: icons[r.name],
    });
    if (autoEnabled) {
      visible.proxies = [autoName];
      hiddenGroups.push(
        Object.assign(buildUrlTestOptions(), {
          name: autoName,
          hidden: true,
          'include-all': true,
          filter: r.re2,
          'exclude-filter': RE2_INFO_EXCLUDE,
        })
      );
    }
    regionVisibleGroups.push(visible);
  }

  const otherAutoName = 'Other Regions · Auto';
  const otherExclude = `${RE2_INFO_EXCLUDE}|${allMainRegionsRe2}`;
  const otherVisible = Object.assign(buildSelectBase(), {
    name: 'Other Regions',
    'include-all': true,
    'exclude-filter': otherExclude,
    icon: icons['Other Regions'],
  });
  if (autoEnabled) {
    otherVisible.proxies = [otherAutoName];
    hiddenGroups.push(
      Object.assign(buildUrlTestOptions(), {
        name: otherAutoName,
        hidden: true,
        'include-all': true,
        'exclude-filter': otherExclude,
      })
    );
  }
  regionVisibleGroups.push(otherVisible);

  // provider 模式下无法预知单地区是否为空，使用多地区合并隐藏自动组避免单地区缺失触发 REJECT 黑洞
  const customServiceLeads = {};
  if (ruleOptionsEnable.AI) {
    hiddenGroups.push(
      Object.assign(buildUrlTestOptions(), {
        name: 'AI · Auto',
        hidden: true,
        'include-all': true,
        'exclude-filter': `${nonHighSmartExclude}|${regionRe2Map['Hong Kong']}`,
      })
    );
    customServiceLeads.AI = ['AI · Auto'];
  }
  if (ruleOptionsEnable.TikTok) {
    hiddenGroups.push(
      Object.assign(buildUrlTestOptions(), {
        name: 'TikTok · Auto',
        hidden: true,
        'include-all': true,
        filter: [
          regionRe2Map.Japan,
          regionRe2Map.Taiwan,
          regionRe2Map.Singapore,
          regionRe2Map['United States'],
        ].join('|'),
        'exclude-filter': nonHighSmartExclude,
      })
    );
    customServiceLeads.TikTok = ['TikTok · Auto'];
  }
  if (ruleOptionsEnable.Crypto) {
    hiddenGroups.push(
      Object.assign(buildUrlTestOptions(), {
        name: 'Crypto · Auto',
        hidden: true,
        'include-all': true,
        'exclude-filter': [
          nonHighSmartExclude,
          regionRe2Map['Hong Kong'],
          regionRe2Map['United States'],
          regionRe2Map.Singapore,
        ].join('|'),
      })
    );
    customServiceLeads.Crypto = ['Crypto · Auto'];
  }

  return assembleAllGroups({
    icons,
    activeRegionNames,
    manualGroup,
    smartGroup,
    regionGroups: regionVisibleGroups,
    hiddenGroups,
    customServiceLeads,
  });
}

function assembleAllGroups({
  icons,
  activeRegionNames,
  manualGroup,
  smartGroup,
  regionGroups,
  hiddenGroups,
  customServiceLeads,
}) {
  const hasRegion = (name) => activeRegionNames.indexOf(name) !== -1;
  const leads = customServiceLeads || {};

  const proxyEntry = unique(['Smart'].concat(activeRegionNames, ['Manual']));
  const proxyFirst = unique(['Proxy', 'Smart'].concat(activeRegionNames, ['Manual', 'DIRECT']));
  const directFirst = unique(['DIRECT', 'Proxy', 'Smart'].concat(activeRegionNames, ['Manual']));
  const gameFirst = unique(['Proxy', 'DIRECT', 'Smart'].concat(activeRegionNames, ['Manual']));

  // AI 默认优先非港地区（美 → 日 → 新 → 台），规避 OpenAI / Claude / Gemini 屏蔽香港 IP
  const aiPreferred = leads.AI || ['United States', 'Japan', 'Singapore', 'Taiwan'].filter(hasRegion);
  const aiProxies = unique(aiPreferred.concat(['Proxy', 'Smart'], activeRegionNames, ['Manual', 'DIRECT']));

  // TikTok 默认优先日本（无日本时按 台 → 新 → 美 顺延，同样规避香港）
  const tiktokRegionHits = ['Japan', 'Taiwan', 'Singapore', 'United States'].filter(hasRegion);
  const tiktokPreferred = leads.TikTok || (tiktokRegionHits.length > 0 ? [tiktokRegionHits[0]] : []);
  const tiktokProxies = unique(
    tiktokPreferred.concat(
      ['Proxy', 'Smart'],
      activeRegionNames,
      ['Manual', 'DIRECT']
    )
  );

  // Crypto 默认优先台湾（避开美/港/新对币安与 OKX 的高风险合规限制），其次日本与其他地区
  const cryptoPreferred = leads.Crypto || ['Taiwan', 'Japan', 'Other Regions'].filter(hasRegion);
  const cryptoProxies = unique(
    cryptoPreferred.concat(['Proxy', 'Smart'], activeRegionNames, ['Manual', 'DIRECT'])
  );

  const groups = [
    Object.assign(buildSelectBase(), { name: 'Proxy', proxies: proxyEntry, icon: icons.Proxy }),
    manualGroup,
  ];

  const serviceDefs = [
    { key: 'AI', proxies: aiProxies, icon: icons.AI },
    { key: 'YouTube', proxies: proxyFirst, icon: icons.YouTube },
    { key: 'TikTok', proxies: tiktokProxies, icon: icons.TikTok },
    { key: 'Telegram', proxies: proxyFirst, icon: icons.Telegram },
    { key: 'Discord', proxies: proxyFirst, icon: icons.Discord },
    { key: 'Twitter', proxies: proxyFirst, icon: icons.Twitter },
    { key: 'Meta', proxies: proxyFirst, icon: icons.Meta },
    { key: 'Netflix', proxies: proxyFirst, icon: icons.Netflix },
    { key: 'Spotify', proxies: proxyFirst, icon: icons.Spotify },
    { key: 'Google', proxies: proxyFirst, icon: icons.Google },
    { key: 'GitHub', proxies: proxyFirst, icon: icons.GitHub },
    { key: 'Game', proxies: gameFirst, icon: icons.Game },
    { key: 'Crypto', proxies: cryptoProxies, icon: icons.Crypto },
    { key: 'Apple', proxies: directFirst, icon: icons.Apple },
    { key: 'Microsoft', proxies: directFirst, icon: icons.Microsoft },
    { key: 'PayPal', proxies: directFirst, icon: icons.PayPal },
    { key: 'AdBlock', proxies: ['REJECT', 'REJECT-DROP', 'PASS'], icon: icons.AdBlock },
  ];

  for (let i = 0; i < serviceDefs.length; i++) {
    const svc = serviceDefs[i];
    if (!ruleOptionsEnable[svc.key]) continue;
    groups.push(
      Object.assign(buildSelectBase(), {
        name: svc.key,
        proxies: svc.proxies,
        icon: svc.icon,
      })
    );
  }

  groups.push(
    Object.assign(buildSelectBase(), { name: 'Final', proxies: ['Proxy', 'DIRECT'], icon: icons.Final }),
    smartGroup
  );

  return groups.concat(regionGroups, hiddenGroups);
}

// ================================
// 规则集（rule-providers）
// ================================

function withProviderFetchProxy(provider) {
  if (!ruleOptionsEnable.启用CDN加速规则集) {
    provider.proxy = 'Proxy';
  }
  return provider;
}

function lanxuProvider(fileName) {
  return withProviderFetchProxy({
    type: 'http',
    behavior: 'classical',
    format: 'yaml',
    url: githubRawUrl('Valiumlove', 'MultiClientProxyCore', 'main', `rules/Mihomo/${encodeURIComponent(fileName)}.yaml`),
    path: `./ruleset/loondrift/${fileName}.yaml`,
    interval: SETTINGS.ruleInterval,
  });
}

function mrsProvider(behavior, subPath, localName) {
  return withProviderFetchProxy({
    type: 'http',
    behavior,
    format: 'mrs',
    url: githubRawUrl('MetaCubeX', 'meta-rules-dat', 'meta', `geo/${subPath}`),
    path: `./ruleset/loondrift/${localName}.mrs`,
    interval: SETTINGS.ruleInterval,
  });
}

function vpsAiProvider(fileName, localName) {
  return withProviderFetchProxy({
    type: 'http',
    behavior: 'classical',
    format: 'yaml',
    url: githubRawUrl('VPSDance', 'ai-proxy-rules', 'main', `rules/clash/${fileName}`),
    path: `./ruleset/loondrift/${localName}.yaml`,
    interval: SETTINGS.ruleInterval,
  });
}

function buildRuleProviders() {
  const useMrs = ruleOptionsEnable.使用MRS规则集;
  const domainOrLanxu = (mrsFile, localName, yamlName) =>
    useMrs ? mrsProvider('domain', `geosite/${mrsFile}`, localName) : lanxuProvider(yamlName);

  const providers = {
    Lan: domainOrLanxu('private.mrs', 'geosite-private', 'Lan'),
    'AI-CN': vpsAiProvider('cn.yaml', 'AI-CN'),
    'CN-Domain': domainOrLanxu('cn.mrs', 'geosite-cn', 'China'),
    Global: domainOrLanxu('geolocation-!cn.mrs', 'geosite-non-cn', 'Global'),
    'CN-IP': useMrs
      ? mrsProvider('ipcidr', 'geoip/cn.mrs', 'geoip-cn')
      : lanxuProvider('ChinaIPs'),
  };

  if (useMrs) {
    providers['Lan-IP'] = mrsProvider('ipcidr', 'geoip/private.mrs', 'geoip-private');
  }

  if (ruleOptionsEnable.AdBlock) {
    providers.AdBlock = domainOrLanxu('category-ads-all.mrs', 'category-ads-all', 'AdvertisingLite');
  }

  if (ruleOptionsEnable.AI) {
    providers['AI-Global'] = vpsAiProvider('global.yaml', 'AI-Global');
  }
  if (ruleOptionsEnable.YouTube) {
    providers.YouTube = domainOrLanxu('youtube.mrs', 'geosite-youtube', 'YouTube');
  }
  if (ruleOptionsEnable.TikTok) {
    providers.TikTok = domainOrLanxu('tiktok.mrs', 'geosite-tiktok', 'TikTok');
  }
  if (ruleOptionsEnable.Google) {
    // GoogleFCM 含 26 条推送专用 IP 段，固定使用 classical 规则避免丢失移动端直连 IP 推送
    providers.GoogleFCM = lanxuProvider('GoogleFCM');
    providers.Google = domainOrLanxu('google.mrs', 'geosite-google', 'Google');
    if (useMrs) {
      providers['Google-IP'] = mrsProvider('ipcidr', 'geoip/google.mrs', 'geoip-google');
    }
  }
  if (ruleOptionsEnable.GitHub) {
    providers.GitHub = domainOrLanxu('github.mrs', 'geosite-github', 'GitHub');
  }
  if (ruleOptionsEnable.Apple) {
    providers.Apple = domainOrLanxu('apple.mrs', 'geosite-apple', 'Apple');
  }
  if (ruleOptionsEnable.Telegram) {
    providers.Telegram = domainOrLanxu('telegram.mrs', 'geosite-telegram', 'Telegram');
    if (useMrs) {
      providers['Telegram-IP'] = mrsProvider('ipcidr', 'geoip/telegram.mrs', 'geoip-telegram');
    }
  }
  if (ruleOptionsEnable.Discord) {
    providers.Discord = domainOrLanxu('discord.mrs', 'geosite-discord', 'Discord');
  }
  if (ruleOptionsEnable.Twitter) {
    providers.Twitter = domainOrLanxu('twitter.mrs', 'geosite-twitter', 'Twitter');
    if (useMrs) {
      providers['Twitter-IP'] = mrsProvider('ipcidr', 'geoip/twitter.mrs', 'geoip-twitter');
    }
  }
  if (ruleOptionsEnable.Meta) {
    providers.Threads = domainOrLanxu('threads.mrs', 'geosite-threads', 'Threads');
    providers.Facebook = domainOrLanxu('facebook.mrs', 'geosite-facebook', 'Facebook');
    providers.Instagram = domainOrLanxu('instagram.mrs', 'geosite-instagram', 'Instagram');
    providers.Whatsapp = domainOrLanxu('whatsapp.mrs', 'geosite-whatsapp', 'Whatsapp');
    if (useMrs) {
      providers['Meta-IP'] = mrsProvider('ipcidr', 'geoip/facebook.mrs', 'geoip-facebook');
    }
  }
  if (ruleOptionsEnable.Netflix) {
    providers.Netflix = domainOrLanxu('netflix.mrs', 'geosite-netflix', 'Netflix');
    if (useMrs) {
      providers['Netflix-IP'] = mrsProvider('ipcidr', 'geoip/netflix.mrs', 'geoip-netflix');
    }
  }
  if (ruleOptionsEnable.Spotify) {
    providers.Spotify = domainOrLanxu('spotify.mrs', 'geosite-spotify', 'Spotify');
  }
  if (ruleOptionsEnable.PayPal) {
    providers.PayPal = domainOrLanxu('paypal.mrs', 'geosite-paypal', 'PayPal');
  }
  if (ruleOptionsEnable.Crypto) {
    providers.Binance = domainOrLanxu('binance.mrs', 'geosite-binance', 'Binance');
    providers.OKX = domainOrLanxu('okx.mrs', 'geosite-okx', 'OKX');
    providers.Cryptocurrency = domainOrLanxu(
      'category-cryptocurrency.mrs',
      'geosite-cryptocurrency',
      'Cryptocurrency'
    );
  }
  if (ruleOptionsEnable.Game) {
    providers.SteamCN = domainOrLanxu('steam@cn.mrs', 'geosite-steam-cn', 'SteamCN');
    providers.GameDownload = domainOrLanxu(
      'category-game-platforms-download.mrs',
      'geosite-game-download',
      'GameDownload'
    );
    providers.Steam = domainOrLanxu('steam.mrs', 'geosite-steam', 'Steam');
    providers.Epic = domainOrLanxu('epicgames.mrs', 'geosite-epicgames', 'Epic');
    providers.PlayStation = domainOrLanxu('playstation.mrs', 'geosite-playstation', 'PlayStation');
    providers.Xbox = domainOrLanxu('xbox.mrs', 'geosite-xbox', 'Xbox');
    providers.Nintendo = domainOrLanxu('nintendo.mrs', 'geosite-nintendo', 'Nintendo');
    providers.GlobalGame = domainOrLanxu('category-games-!cn.mrs', 'geosite-games-non-cn', 'GlobalGame');
  }
  if (ruleOptionsEnable.Microsoft) {
    providers.Microsoft = domainOrLanxu('microsoft.mrs', 'geosite-microsoft', 'Microsoft');
  }

  return providers;
}

// ================================
// 路由规则（rules）
// ================================

function buildRules() {
  const useMrs = ruleOptionsEnable.使用MRS规则集;
  const domainRule = (setName, policy) =>
    useMrs ? `RULE-SET,${setName},${policy}` : `RULE-SET,${setName},${policy},no-resolve`;

  const rules = [
    // 1. DNS 上游固定出站（配合 dns.respect-rules: true 与 default-nameserver）
    'IP-CIDR,1.1.1.1/32,Proxy,no-resolve',
    'IP-CIDR,8.8.8.8/32,Proxy,no-resolve',
    'IP-CIDR,223.5.5.5/32,DIRECT,no-resolve',
    'IP-CIDR,1.12.12.12/32,DIRECT,no-resolve',
    'IP-CIDR,119.29.29.29/32,DIRECT,no-resolve',

    // 2. 局域网与私有地址优先直连
    'DOMAIN-SUFFIX,local,DIRECT',
    'DOMAIN-SUFFIX,lan,DIRECT',
    'DOMAIN-SUFFIX,localdomain,DIRECT',
    'DOMAIN-SUFFIX,home.arpa,DIRECT',
    domainRule('Lan', 'DIRECT'),
  ];
  if (useMrs) {
    rules.push('RULE-SET,Lan-IP,DIRECT,no-resolve');
  }

  // 3. 精准屏蔽海外代理 QUIC（UDP 443），排除国内域名与国内 IP，保留国内直连 HTTP/3
  if (ruleOptionsEnable.屏蔽代理QUIC流量) {
    const cnDomainCond = useMrs ? '(RULE-SET,CN-Domain)' : '(RULE-SET,CN-Domain,no-resolve)';
    rules.push(
      `AND,((NETWORK,UDP),(DST-PORT,443),(NOT,((OR,(${cnDomainCond},(DOMAIN-SUFFIX,cn),(RULE-SET,CN-IP,no-resolve)))))),REJECT`
    );
  }

  // 4. 广告拦截（支持 REJECT / REJECT-DROP / PASS；切 PASS 时继续匹配下方正常规则）
  if (ruleOptionsEnable.AdBlock) {
    rules.push(domainRule('AdBlock', 'AdBlock'));
  }

  // 5. 核心服务分流（顺序对齐 Egern.yaml）
  if (ruleOptionsEnable.Meta) rules.push(domainRule('Threads', 'Meta'));
  if (ruleOptionsEnable.Google) rules.push('RULE-SET,GoogleFCM,Google,no-resolve');
  if (ruleOptionsEnable.YouTube) rules.push(domainRule('YouTube', 'YouTube'));
  if (ruleOptionsEnable.TikTok) rules.push(domainRule('TikTok', 'TikTok'));
  rules.push('RULE-SET,AI-CN,DIRECT,no-resolve');
  if (ruleOptionsEnable.AI) rules.push('RULE-SET,AI-Global,AI,no-resolve');
  if (ruleOptionsEnable.Google) {
    rules.push(domainRule('Google', 'Google'));
    if (useMrs) rules.push('RULE-SET,Google-IP,Google,no-resolve');
  }
  if (ruleOptionsEnable.GitHub) rules.push(domainRule('GitHub', 'GitHub'));
  if (ruleOptionsEnable.Apple) rules.push(domainRule('Apple', 'Apple'));
  if (ruleOptionsEnable.Telegram) {
    rules.push(domainRule('Telegram', 'Telegram'));
    if (useMrs) rules.push('RULE-SET,Telegram-IP,Telegram,no-resolve');
  }
  if (ruleOptionsEnable.Discord) rules.push(domainRule('Discord', 'Discord'));
  if (ruleOptionsEnable.Twitter) {
    rules.push(domainRule('Twitter', 'Twitter'));
    if (useMrs) rules.push('RULE-SET,Twitter-IP,Twitter,no-resolve');
  }
  if (ruleOptionsEnable.Meta) {
    rules.push(
      domainRule('Facebook', 'Meta'),
      domainRule('Instagram', 'Meta'),
      domainRule('Whatsapp', 'Meta')
    );
    if (useMrs) rules.push('RULE-SET,Meta-IP,Meta,no-resolve');
  }
  if (ruleOptionsEnable.Netflix) {
    rules.push(domainRule('Netflix', 'Netflix'));
    if (useMrs) rules.push('RULE-SET,Netflix-IP,Netflix,no-resolve');
  }
  if (ruleOptionsEnable.Spotify) rules.push(domainRule('Spotify', 'Spotify'));
  if (ruleOptionsEnable.PayPal) rules.push(domainRule('PayPal', 'PayPal'));
  if (ruleOptionsEnable.Crypto) {
    rules.push(
      domainRule('Binance', 'Crypto'),
      domainRule('OKX', 'Crypto'),
      domainRule('Cryptocurrency', 'Crypto')
    );
  }

  // 6. 游戏平台分流（置于 Microsoft 之前，避免 Xbox 被 Microsoft 抢先匹配）
  if (ruleOptionsEnable.Game) {
    rules.push(
      domainRule('SteamCN', 'DIRECT'),
      domainRule('GameDownload', 'DIRECT'),
      domainRule('Steam', 'Game'),
      domainRule('Epic', 'Game'),
      domainRule('PlayStation', 'Game'),
      domainRule('Xbox', 'Game'),
      domainRule('Nintendo', 'Game'),
      domainRule('GlobalGame', 'Game')
    );
  }

  if (ruleOptionsEnable.Microsoft) rules.push(domainRule('Microsoft', 'Microsoft'));

  // 7. 国内、海外与兜底
  rules.push(
    domainRule('CN-Domain', 'DIRECT'),
    'DOMAIN-SUFFIX,cn,DIRECT',
    domainRule('Global', 'Proxy'),
    'RULE-SET,CN-IP,DIRECT,no-resolve',
    'MATCH,Final'
  );

  return rules;
}

// ================================
// 机场私有 DNS 提取（仅作用于 proxy-server-nameserver-policy）
// ================================

const PUBLIC_DNS_IPV4_RE =
  /(?:^|[^\d.])(?:223\.[56]\.[56]\.[56]|119\.2[89]\.2[89]\.2[89]|182\.254\.11[68]\.11[68]|1\.12\.12\.12|120\.53\.53\.53|114\.114\.11[45]\.11[0459]|180\.76\.76\.76|1\.2\.4\.8|210\.2\.4\.8|180\.184\.[12]\.[12]|101\.6\.6\.6|1\.1\.1\.[123]|1\.0\.0\.[123]|8\.8\.[48]\.[48]|9\.9\.9\.(?:9|10|11)|149\.112\.112\.(?:9|10|11|112)|208\.67\.22[02]\.(?:22[02]|123)|94\.140\.1[45]\.(?:1[456]|14[01])|76\.76\.(?:2|10)\.\d{1,3}|185\.222\.222\.222|45\.11\.45\.11|4\.2\.2\.[1-6])(?:[^\d.]|$)/;

const PUBLIC_DNS_IPV6_OR_HOST_RE =
  /2400:3200:(?::1|baba::1)|2402:4e00::|2400:da00::6666|240c::66(?:66|44)|2606:4700:4700::(?:1111|1001|1112|1002)|2001:4860:4860::(?:8888|8844)|2620:fe::(?:fe|9)|2620:119:(?:35::35|53::53)|2a10:50c0::(?:ad1|ad2)|alidns|doh\.pub|dot\.pub|dns\.pub|dnspod|dns\.baidu|cnnic|doh\.360|dot\.360|dns\.360|onedns\.net|quad101|twnic|cloudflare|one\.one\.one\.one|dns\.google|quad9|opendns|adguard|controld|cleanbrowsing|yandex|mullvad|dns\.sb|doh\.sb|nextdns|dns\.apple|rubyfish|tuna\.tsinghua/i;

const LOCAL_OR_LAN_DNS_RE =
  /(?:^|[^\d.])(?:127\.\d{1,3}\.\d{1,3}\.\d{1,3}|0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3})(?:[^\d.]|$)|(?:^|\/\/|\[)(?:::1?|fe80:[0-9a-f:]*)(?:\]|:|\/|$)/i;

function isIpLiteral(host) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf(':') !== -1;
}

/**
 * 清理 DNS 地址中的旧策略组后缀，但完整保留 Mihomo `#` 连接参数（如 skip-cert-verify=true / h3=true / ecs=...）
 */
function stripDnsGroupSuffix(dns) {
  const str = String(dns || '').trim();
  const idx = str.indexOf('#');
  if (idx === -1) return str;
  const base = str.slice(0, idx).trim();
  const rawParams = str
    .slice(idx + 1)
    .split('&')
    .map((s) => s.trim())
    .filter(Boolean);

  const keptParams = [];
  for (let i = 0; i < rawParams.length; i++) {
    const token = rawParams[i];
    if (token.indexOf('=') !== -1) {
      keptParams.push(token);
    } else {
      const lower = token.toLowerCase();
      if (lower.indexOf('direct') !== -1 || lower.indexOf('直连') !== -1) {
        keptParams.push('DIRECT');
      }
    }
  }

  return keptParams.length > 0 ? `${base}#${keptParams.join('&')}` : base;
}

function isLocalOrPublicDns(dns, listenValue) {
  const raw = String(dns || '').trim();
  const hashIdx = raw.indexOf('#');
  const val = (hashIdx === -1 ? raw : raw.slice(0, hashIdx)).trim().toLowerCase();
  if (!val) return true;
  if (
    val === 'system' ||
    val === 'system://' ||
    val.indexOf('dhcp://') === 0 ||
    val.indexOf('rcode://') === 0
  ) {
    return true;
  }
  if (val.indexOf('localhost') !== -1 || LOCAL_OR_LAN_DNS_RE.test(val)) {
    return true;
  }
  if (typeof listenValue === 'string' && listenValue && val.indexOf(listenValue.toLowerCase()) !== -1) {
    return true;
  }
  return PUBLIC_DNS_IPV4_RE.test(val) || PUBLIC_DNS_IPV6_OR_HOST_RE.test(val);
}

function matchSingleDomainPattern(p, d) {
  if (!p || !d) return false;
  if (p.indexOf('rule-set:') === 0 || p.indexOf('geosite:') === 0) return false;
  if (p.indexOf('+. ') === 0) return false;
  if (p.slice(0, 2) === '+.') {
    const suffix = p.slice(2);
    return d === suffix || d.slice(-(suffix.length + 1)) === `.${suffix}`;
  }
  if (p[0] === '.') {
    const suffix = p.slice(1);
    return d !== suffix && d.slice(-(suffix.length + 1)) === `.${suffix}`;
  }
  if (p.indexOf('*') !== -1) {
    const pParts = p.split('.');
    const dParts = d.split('.');
    if (pParts.length !== dParts.length) return false;
    for (let i = 0; i < pParts.length; i++) {
      if (pParts[i] !== '*' && pParts[i] !== dParts[i]) return false;
    }
    return true;
  }
  return p === d;
}

function matchSimpleDomainPattern(pattern, domain) {
  const rawPattern = String(pattern || '').toLowerCase().trim();
  const d = String(domain || '').toLowerCase().trim();
  if (!rawPattern || !d) return false;
  if (rawPattern.indexOf('rule-set:') === 0 || rawPattern.indexOf('geosite:') === 0) {
    return false;
  }
  const subPatterns = rawPattern.split(',');
  for (let i = 0; i < subPatterns.length; i++) {
    if (matchSingleDomainPattern(subPatterns[i].trim(), d)) {
      return true;
    }
  }
  return false;
}

function isSpecificDomainPattern(pattern) {
  const parts = String(pattern || '')
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  for (let i = 0; i < parts.length; i++) {
    const core = parts[i].replace(/^\+?\.|^\*\./, '');
    if (!core || core === '*' || core.indexOf('.') === -1) {
      return false;
    }
  }
  return true;
}

/**
 * 提取机场订阅中专用于解析节点域名的私有 DNS，并严格限定在 proxy-server-nameserver-policy：
 * - 仅针对代理节点自身的 server 域名生效，绝不参与任何业务网站解析（零业务 DNS 泄露）
 * - 自动过滤掉公共 DNS、本地回环、LAN 网关及 dhcp:// 等接口级地址
 */
function extractAirportPrivateDnsPolicy(config) {
  if (!ruleOptionsEnable.保留机场私有DNS) return null;
  const origDns = config && config.dns && typeof config.dns === 'object' ? config.dns : null;
  if (!origDns) return null;

  const rawProxies = Array.isArray(config.proxies) ? config.proxies : [];
  const proxyDomains = unique(
    rawProxies
      .filter((p) => p && typeof p.server === 'string' && p.server && !isIpLiteral(p.server.trim()))
      .map((p) => p.server.trim().toLowerCase())
  );
  if (proxyDomains.length === 0) return null;

  const toList = (val) =>
    (Array.isArray(val) ? val : val ? [val] : [])
      .map((item) => String(item || '').trim())
      .filter(Boolean);

  const listenValue = origDns.listen;
  const origProxyNs = toList(origDns['proxy-server-nameserver']);
  const hasProxyNs = origProxyNs.length > 0;
  const sourceNs = hasProxyNs ? origProxyNs : toList(origDns.nameserver);

  // 同时扫描 proxy-server-nameserver-policy 与常规 nameserver-policy（前者优先）
  const policySources = [
    origDns['proxy-server-nameserver-policy'],
    origDns['nameserver-policy'],
  ];

  const policyOut = {};
  const coveredDomains = {};

  // 1) 保留原 policy 中命中节点域名且指向非公共/非本地 DNS 的条目
  for (let s = 0; s < policySources.length; s++) {
    const sourcePolicy = policySources[s];
    if (!sourcePolicy || typeof sourcePolicy !== 'object') continue;
    const keys = Object.keys(sourcePolicy);
    for (let i = 0; i < keys.length; i++) {
      const pattern = keys[i];
      const matchedDomains = proxyDomains.filter(
        (d) => !coveredDomains[d] && matchSimpleDomainPattern(pattern, d)
      );
      if (matchedDomains.length === 0) continue;

      const cleanedDns = unique(
        toList(sourcePolicy[pattern])
          .map(stripDnsGroupSuffix)
          .filter((d) => d && !isLocalOrPublicDns(d, listenValue))
      );
      if (cleanedDns.length === 0) continue;

      if (isSpecificDomainPattern(pattern) && !policyOut[pattern]) {
        policyOut[pattern] = cleanedDns;
      } else {
        for (let j = 0; j < matchedDomains.length; j++) {
          policyOut[matchedDomains[j]] = cleanedDns;
        }
      }
      for (let j = 0; j < matchedDomains.length; j++) {
        coveredDomains[matchedDomains[j]] = true;
      }
    }
  }

  // 2) 若原订阅在 nameserver / proxy-server-nameserver 里写了私有 DNS，仅补齐未覆盖的节点域名
  const privateNs = unique(
    sourceNs
      .map(stripDnsGroupSuffix)
      .filter((d) => d && !isLocalOrPublicDns(d, listenValue))
  );
  if (privateNs.length > 0) {
    for (let i = 0; i < proxyDomains.length; i++) {
      const domain = proxyDomains[i];
      if (!coveredDomains[domain]) {
        policyOut[domain] = privateNs;
      }
    }
  }

  return Object.keys(policyOut).length > 0 ? policyOut : null;
}

// ================================
// 防泄露 DNS（Fake-IP）与域名嗅探
// ================================

function buildDns(config) {
  const nameserverPolicy = {
    // 局域网与系统连通性检测交由当前网络 DNS
    '+.local': 'system',
    '+.lan': 'system',
    '+.localdomain': 'system',
    '+.home.arpa': 'system',
    '+.arpa': 'system',
    '+.msftconnecttest.com': 'system',
    '+.msftncsi.com': 'system',

    // 国内域名交由国内加密 DoH
    'rule-set:AI-CN': CN_DOH,
    'rule-set:CN-Domain': CN_DOH,
    '+.cn': CN_DOH,
  };

  if (ruleOptionsEnable.Game) {
    nameserverPolicy['rule-set:SteamCN'] = CN_DOH;
    nameserverPolicy['rule-set:GameDownload'] = CN_DOH;
  }

  const fakeIpFilter = [];
  if (ruleOptionsEnable.使用MRS规则集) {
    fakeIpFilter.push('rule-set:Lan');
  }
  fakeIpFilter.push(
    '+.lan',
    '+.local',
    '+.localdomain',
    '+.home.arpa',
    '+.arpa',
    '+.localhost',
    '+.ts.net',
    '+.router.asus.com',
    '+.miwifi.com',
    '+.tplogin.cn',
    '+.falogin.cn',
    '+.melogin.cn',
    '+.tendawifi.com',
    'console.gl-inet.com',
    '+.msftconnecttest.com',
    '+.msftncsi.com',
    'captive.apple.com',
    'connectivitycheck.platform.hicloud.com',
    'connectivitycheck.gstatic.com',
    '+.networkcheck.kde.org',
    'nmcheck.gnome.org',
    'detectportal.firefox.com',
    'time.*.com',
    'time.*.gov',
    'time.*.edu.cn',
    'time.*.apple.com',
    'ntp.*.com',
    '+.pool.ntp.org',
    '+.stun.*.*',
    '+.stun.*.*.*',
    '+.stun.*.*.*.*',
    '+.stun.*.*.*.*.*',
    'lens.l.google.com',
    '*.n.n.srv.nintendo.net',
    '+.stun.playstation.net',
    'xbox.*.*.microsoft.com',
    '*.*.xboxlive.com',
    '+.steamcontent.com',
    '+.steamserver.net',
    '+.battlenet.com.cn',
    '+.wotgame.cn',
    '+.wggames.cn',
    '+.wowsgame.cn',
    '+.wtpcdn.com',
    'localhost.ptlogin2.qq.com',
    'localhost.sec.qq.com',
    'localhost.*.weixin.qq.com',
    '+.music.163.com',
    '*.126.net',
    'musicapi.taihe.com',
    'music.taihe.com',
    'songsearch.kugou.com',
    'trackercdn.kugou.com',
    '*.kuwo.cn',
    '+.y.qq.com',
    'streamoc.music.tc.qq.com',
    'mobileoc.music.tc.qq.com',
    'isure.stream.qqmusic.qq.com',
    'dl.stream.qqmusic.qq.com',
    'aqqmusic.tc.qq.com',
    'amobile.music.tc.qq.com',
    '+.music.migu.cn'
  );

  const dns = {
    enable: true,
    ipv6: ruleOptionsEnable.启用IPv6,
    'cache-algorithm': 'arc',
    'prefer-h3': false,
    'respect-rules': true,
    'enhanced-mode': 'fake-ip',
    'fake-ip-range': '198.18.0.1/16',
    'fake-ip-filter-mode': 'blacklist',
    'use-hosts': true,
    'use-system-hosts': true,

    'default-nameserver': ['223.5.5.5', '119.29.29.29'],
    'proxy-server-nameserver': CN_DOH,

    // 命中 DIRECT 的流量（含默认直连的 Apple / Microsoft / PayPal）走国内 DoH；
    // 局域网域名经 direct-nameserver-follow-policy 优先命中 system
    'direct-nameserver': CN_DOH,
    'direct-nameserver-follow-policy': true,

    // 默认走海外 DoH（由顶层 IP-CIDR 经 Proxy 出站），零 DNS 泄露
    nameserver: PUBLIC_DOH,
    'nameserver-policy': nameserverPolicy,

    'fake-ip-filter': fakeIpFilter,
  };

  if (ruleOptionsEnable.启用IPv6) {
    dns['fake-ip-range6'] = 'fc00::/18';
  }

  const privatePolicy = extractAirportPrivateDnsPolicy(config);
  if (privatePolicy) {
    dns['proxy-server-nameserver-policy'] = privatePolicy;
  }

  return dns;
}

function buildSniffer() {
  return {
    enable: true,
    'force-dns-mapping': true,
    'parse-pure-ip': true,
    // 顶层保持 false：嗅探到的 SNI 仍正常参与域名规则分流，同时不覆盖本地 hosts / 优选 IP 直连目标
    'override-destination': false,
    sniff: {
      HTTP: {
        ports: [80, '8080-8880'],
        'override-destination': true,
      },
      TLS: {
        ports: [443, 8443],
      },
      QUIC: {
        ports: [443, 8443],
      },
    },
    'skip-domain': [
      'Mijia Cloud',
      '+.io.mi.com',
      '+.push.apple.com',
      '+.oray.com',
      '+.sunlogin.net',
    ],
  };
}

// ================================
// Bettbox / Mihomo 脚本主入口
// ================================

function main(config) {
  if (!config || typeof config !== 'object') {
    return config;
  }

  const icons = getIcons();
  const proxyGroups = buildProxyGroups(config, icons);
  if (!proxyGroups) {
    return config;
  }

  const dnsConfig = buildDns(config);

  config.ipv6 = ruleOptionsEnable.启用IPv6;
  config['unified-delay'] = true;
  config['tcp-concurrent'] = true;
  config['keep-alive-idle'] = 15;
  config['keep-alive-interval'] = 15;
  config['find-process-mode'] = 'strict';
  config['global-client-fingerprint'] = 'chrome';
  config.profile = Object.assign({}, config.profile, {
    'store-selected': true,
    'store-fake-ip': true,
  });

  config.sniffer = buildSniffer();
  config.dns = dnsConfig;
  config['proxy-groups'] = proxyGroups;
  config['rule-providers'] = buildRuleProviders();
  config.rules = buildRules();

  return config;
}
