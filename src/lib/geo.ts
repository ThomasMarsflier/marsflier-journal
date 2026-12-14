export interface GeoInfo {
  country: string;
  region: string;
  city: string;
  locationLabel: string;
}

const COUNTRY_ZH: Record<string, string> = {
  CN: "中国",
  HK: "中国香港",
  MO: "中国澳门",
  TW: "中国台湾",
  US: "美国",
  GB: "英国",
  UK: "英国",
  JP: "日本",
  KR: "韩国",
  SG: "新加坡",
  CA: "加拿大",
  AU: "澳大利亚",
  DE: "德国",
  FR: "法国",
  NL: "荷兰",
  RU: "俄罗斯",
  IN: "印度",
  MY: "马来西亚",
  TH: "泰国",
  VN: "越南",
  ID: "印度尼西亚",
  PH: "菲律宾",
  NZ: "新西兰",
  IT: "意大利",
  ES: "西班牙",
  CH: "瑞士",
  SE: "瑞典",
  BR: "巴西",
  MX: "墨西哥",
  AE: "阿联酋",
  China: "中国",
  "Hong Kong": "中国香港",
  Macao: "中国澳门",
  Macau: "中国澳门",
  Taiwan: "中国台湾",
  "United States": "美国",
  "United Kingdom": "英国",
  Japan: "日本",
  "South Korea": "韩国",
  Singapore: "新加坡",
  Canada: "加拿大",
  Australia: "澳大利亚",
  Germany: "德国",
  France: "法国",
};

const CN_PLACE_ZH: Record<string, string> = {
  beijing: "北京",
  shanghai: "上海",
  tianjin: "天津",
  chongqing: "重庆",
  guangdong: "广东",
  zhejiang: "浙江",
  jiangsu: "江苏",
  shandong: "山东",
  fujian: "福建",
  sichuan: "四川",
  hubei: "湖北",
  hunan: "湖南",
  henan: "河南",
  hebei: "河北",
  shaanxi: "陕西",
  shanxi: "山西",
  liaoning: "辽宁",
  jilin: "吉林",
  heilongjiang: "黑龙江",
  anhui: "安徽",
  jiangxi: "江西",
  yunnan: "云南",
  guizhou: "贵州",
  guangxi: "广西",
  hainan: "海南",
  gansu: "甘肃",
  qinghai: "青海",
  ningxia: "宁夏",
  xinjiang: "新疆",
  tibet: "西藏",
  xizang: "西藏",
  "inner mongolia": "内蒙古",
  neimenggu: "内蒙古",
  shenzhen: "深圳",
  guangzhou: "广州",
  hangzhou: "杭州",
  nanjing: "南京",
  suzhou: "苏州",
  chengdu: "成都",
  wuhan: "武汉",
  xian: "西安",
  "xi'an": "西安",
  changsha: "长沙",
  zhengzhou: "郑州",
  qingdao: "青岛",
  dalian: "大连",
  ningbo: "宁波",
  xiamen: "厦门",
  fuzhou: "福州",
  hefei: "合肥",
  kunming: "昆明",
  harbin: "哈尔滨",
  shenyang: "沈阳",
  changchun: "长春",
  jinan: "济南",
  taiyuan: "太原",
  shijiazhuang: "石家庄",
  nanchang: "南昌",
  nanning: "南宁",
  guiyang: "贵阳",
  lanzhou: "兰州",
  haikou: "海口",
  sanya: "三亚",
  wuxi: "无锡",
  dongguan: "东莞",
  foshan: "佛山",
  zhuhai: "珠海",
  "hong kong": "香港",
  macau: "澳门",
  macao: "澳门",
  taipei: "台北",
  tokyo: "东京",
  osaka: "大阪",
  seoul: "首尔",
  singapore: "新加坡",
  london: "伦敦",
  "new york": "纽约",
  "los angeles": "洛杉矶",
  "san francisco": "旧金山",
  seattle: "西雅图",
  paris: "巴黎",
  sydney: "悉尼",
  melbourne: "墨尔本",
  toronto: "多伦多",
  vancouver: "温哥华",
};

function normalizePlace(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\s+(Province|Municipality|Autonomous Region|SAR|City)$/i, "")
    .replace(/(省|市|自治区|特别行政区)$/, "")
    .trim();
  if (!cleaned) return "";
  const mapped = CN_PLACE_ZH[cleaned.toLowerCase()];
  return mapped || cleaned;
}

function normalizeCountry(codeOrName: string): string {
  const trimmed = codeOrName.trim();
  if (!trimmed) return "";
  return COUNTRY_ZH[trimmed] || COUNTRY_ZH[trimmed.toUpperCase()] || trimmed;
}

function safeDecodeHeader(raw: string | null): string {
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function buildLocationLabel(country: string, region: string, city: string): string {
  const parts: string[] = [];
  for (const item of [country, region, city]) {
    const val = item.trim();
    if (!val) continue;
    if (parts.some((p) => p === val || p.endsWith(val))) continue;
    parts.push(val);
  }
  return parts.length > 0 ? parts.join(" · ") : "未知地区";
}

export function extractClientIp(headers: Headers): string {
  // 优先读取腾讯云 EdgeOne、Cloudflare、Nginx/代理标准客户端 IP 头
  const candidates = [
    headers.get("eo-connecting-ip"),
    headers.get("x-tencent-client-ip"),
    headers.get("cf-connecting-ip"),
    headers.get("x-nf-client-connection-ip"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0],
  ];
  for (const raw of candidates) {
    const ip = (raw || "").trim().replace(/^::ffff:/, "");
    if (ip) return ip;
  }
  return "";
}

export function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip === "localhost" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    ip.startsWith("fe80:")
  ) {
    return true;
  }
  if (ip.startsWith("172.")) {
    const second = Number(ip.split(".")[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function maskIp(ip: string): string {
  if (!ip) return "未知 IP";
  if (isPrivateOrLocalIp(ip)) return "本地网络";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.*.*`;
    }
  }
  if (ip.includes(":")) {
    const parts = ip.split(":").filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]}:${parts[1]}:*:*`;
    }
  }
  return ip.slice(0, 12);
}

/** 纯 JS 轻量稳定哈希（零 Node 内置依赖，100% 兼容腾讯云 EdgeOne Pages 边缘运行时） */
export function hashVisitorFallback(ip: string, ua: string): string {
  const input = `${ip}|${ua}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex =
    (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  return `h_${hex}`;
}

export function detectDeviceLabel(ua: string): string {
  const lower = ua.toLowerCase();
  const os = lower.includes("iphone")
    ? "iPhone"
    : lower.includes("ipad")
      ? "iPad"
      : lower.includes("android")
        ? "Android"
        : lower.includes("mac os") || lower.includes("macintosh")
          ? "macOS"
          : lower.includes("windows")
            ? "Windows"
            : lower.includes("linux")
              ? "Linux"
              : "Web";
  const browser = lower.includes("micromessenger")
    ? "WeChat"
    : lower.includes("douyin") || lower.includes("aweme")
      ? "Douyin"
      : lower.includes("xiaohongshu")
        ? "小红书"
        : lower.includes("edg")
          ? "Edge"
          : lower.includes("chrome") && !lower.includes("edg")
            ? "Chrome"
            : lower.includes("firefox")
              ? "Firefox"
              : lower.includes("safari")
                ? "Safari"
                : "Browser";
  return `${os} · ${browser}`;
}

export function isLikelyBot(ua: string): boolean {
  if (!ua) return true;
  return /bot|spider|crawl|slurp|lighthouse|headless|uptime|pingdom|preview|facebookexternalhit|bytespider|ahrefs|semrush|bingpreview|googleother|curl|wget|python-requests/i.test(
    ua,
  );
}

function parsePlatformGeoHeaders(headers: Headers): GeoInfo | null {
  // 1. 腾讯云 EdgeOne 地理信息头（如已开启）
  const eoCountry = safeDecodeHeader(
    headers.get("eo-client-country") || headers.get("x-eo-country"),
  );
  const eoRegion = safeDecodeHeader(
    headers.get("eo-client-region") || headers.get("x-eo-region"),
  );
  const eoCity = safeDecodeHeader(headers.get("eo-client-city") || headers.get("x-eo-city"));
  if (eoCountry || eoRegion || eoCity) {
    const country = normalizeCountry(eoCountry);
    const region = normalizePlace(eoRegion);
    const city = normalizePlace(eoCity);
    return {
      country,
      region,
      city,
      locationLabel: buildLocationLabel(country, region, city),
    };
  }

  // 2. Vercel / Cloudflare 常见地理信息头
  const vercelCountry = safeDecodeHeader(
    headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry"),
  );
  const vercelRegion = safeDecodeHeader(headers.get("x-vercel-ip-country-region"));
  const vercelCity = safeDecodeHeader(headers.get("x-vercel-ip-city"));
  if (vercelCountry || vercelCity) {
    const country = normalizeCountry(vercelCountry);
    const region = normalizePlace(vercelRegion);
    const city = normalizePlace(vercelCity);
    return {
      country,
      region,
      city,
      locationLabel: buildLocationLabel(country, region, city),
    };
  }

  return null;
}

async function lookupIpGeoZh(ip: string): Promise<GeoInfo | null> {
  if (!ip || isPrivateOrLocalIp(ip)) return null;

  // 优先：支持简体中文地名的 ip-api.com
  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN&fields=status,country,regionName,city`,
      {
        signal: AbortSignal.timeout(2200),
        cache: "no-store",
      },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        status?: string;
        country?: string;
        regionName?: string;
        city?: string;
      };
      if (data.status === "success") {
        const country = normalizeCountry(data.country || "");
        const region = normalizePlace(data.regionName || "");
        const city = normalizePlace(data.city || "");
        if (country || region || city) {
          return {
            country,
            region,
            city,
            locationLabel: buildLocationLabel(country, region, city),
          };
        }
      }
    }
  } catch {
    /* fallback below */
  }

  // 备选：HTTPS 的 ipwho.is + 内置中文省市映射
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2200),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        country_code?: string;
        country?: string;
        region?: string;
        city?: string;
      };
      if (data.success) {
        const country = normalizeCountry(data.country_code || data.country || "");
        const region = normalizePlace(data.region || "");
        const city = normalizePlace(data.city || "");
        if (country || region || city) {
          return {
            country,
            region,
            city,
            locationLabel: buildLocationLabel(country, region, city),
          };
        }
      }
    }
  } catch {
    /* ignore */
  }

  return null;
}

export async function resolveGeoFromRequest(headers: Headers, ip: string): Promise<GeoInfo> {
  const fromHeaders = parsePlatformGeoHeaders(headers);
  if (fromHeaders && (fromHeaders.city || fromHeaders.region)) {
    return fromHeaders;
  }

  if (isPrivateOrLocalIp(ip)) {
    return {
      country: "本地",
      region: "",
      city: "",
      locationLabel: "本地开发预览",
    };
  }

  const fromApi = await lookupIpGeoZh(ip);
  if (fromApi) return fromApi;

  if (fromHeaders) return fromHeaders;

  return {
    country: "",
    region: "",
    city: "",
    locationLabel: "未知地区",
  };
}
