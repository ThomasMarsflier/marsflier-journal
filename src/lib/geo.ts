import { createHash } from "node:crypto";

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

export function buildLocationLabel(country: string, region: string, city: string): string {
  const parts: string[] = [];
  for (const item of [country, region, city]) {
    const val = item.trim();
    if (!val) continue;
    // 避免 “中国香港 · 香港” 或 “北京 · 北京” 重复
    if (parts.some((p) => p === val || p.endsWith(val))) continue;
    parts.push(val);
  }
  return parts.length > 0 ? parts.join(" · ") : "未知地区";
}

export function extractClientIp(headers: Headers): string {
  const candidates = [
    headers.get("x-nf-client-connection-ip"),
    headers.get("cf-connecting-ip"),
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

export function hashVisitorFallback(ip: string, ua: string): string {
  return `h_${createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 20)}`;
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

function parseNetlifyGeoHeader(rawHeader: string | null): GeoInfo | null {
  if (!rawHeader) return null;
  try {
    const decoded = Buffer.from(rawHeader, "base64").toString("utf-8");
    const parsed = JSON.parse(decoded) as {
      city?: string;
      subdivision?: { name?: string; code?: string };
      country?: { name?: string; code?: string };
    };
    const country = normalizeCountry(parsed.country?.code || parsed.country?.name || "");
    const region = normalizePlace(parsed.subdivision?.name || "");
    const city = normalizePlace(parsed.city || "");
    if (!country && !region && !city) return null;
    return {
      country,
      region,
      city,
      locationLabel: buildLocationLabel(country, region, city),
    };
  } catch {
    return null;
  }
}

function parsePlatformGeoHeaders(headers: Headers): GeoInfo | null {
  const nf = parseNetlifyGeoHeader(headers.get("x-nf-geo"));
  if (nf) return nf;

  const vercelCountry = headers.get("x-vercel-ip-country") || headers.get("cf-ipcountry") || "";
  const vercelRegion = headers.get("x-vercel-ip-country-region") || "";
  const vercelCity = headers.get("x-vercel-ip-city") || "";
  if (vercelCountry || vercelCity) {
    const safeDecode = (s: string) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    };
    const country = normalizeCountry(safeDecode(vercelCountry));
    const region = normalizePlace(safeDecode(vercelRegion));
    const city = normalizePlace(safeDecode(vercelCity));
    return {
      country,
      region,
      city,
      locationLabel: buildLocationLabel(country, region, city),
    };
  }

  return null;
}

async function lookupIpGeoExternal(ip: string): Promise<GeoInfo | null> {
  if (!ip || isPrivateOrLocalIp(ip)) return null;
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2200),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      success?: boolean;
      country_code?: string;
      country?: string;
      region?: string;
      city?: string;
    };
    if (!data.success) return null;
    const country = normalizeCountry(data.country_code || data.country || "");
    const region = normalizePlace(data.region || "");
    const city = normalizePlace(data.city || "");
    if (!country && !region && !city) return null;
    return {
      country,
      region,
      city,
      locationLabel: buildLocationLabel(country, region, city),
    };
  } catch {
    return null;
  }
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

  const fromApi = await lookupIpGeoExternal(ip);
  if (fromApi) return fromApi;

  if (fromHeaders) return fromHeaders;

  return {
    country: "",
    region: "",
    city: "",
    locationLabel: "未知地区",
  };
}
