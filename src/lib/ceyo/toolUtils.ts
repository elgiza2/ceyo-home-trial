/**
 * Pure helpers behind the everyday-utility catalogue tools
 * (color_contrast, unit_converter, json_tools, text_stats, slugify_url
 * in catalogTools.server.ts). Client-safe and dependency-free so the
 * maths/formatting can be unit-tested without any server or network
 * context, and reused later by other surfaces.
 */

export function parseHexColor(input: string): { r: number; g: number; b: number } {
  const raw = String(input ?? "").trim().replace(/^#/, "");
  const hex = raw.length === 3 ? [...raw].map((c) => c + c).join("") : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error(`Invalid hex colour "${input}" (use #RGB or #RRGGBB)`);
  const n = parseInt(hex, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const lin = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

export type ContrastResult = {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
};

export function contrastRatio(a: string, b: string): ContrastResult {
  const la = relativeLuminance(parseHexColor(a));
  const lb = relativeLuminance(parseHexColor(b));
  const raw = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  return {
    ratio: Math.round(raw * 100) / 100,
    aaNormal: raw >= 4.5,
    aaLarge: raw >= 3,
    aaaNormal: raw >= 7,
    aaaLarge: raw >= 4.5,
  };
}

const UNIT_FACTORS: Record<string, { category: string; factor: number }> = {
  mm: { category: "length", factor: 0.001 },
  cm: { category: "length", factor: 0.01 },
  m: { category: "length", factor: 1 },
  km: { category: "length", factor: 1000 },
  in: { category: "length", factor: 0.0254 },
  ft: { category: "length", factor: 0.3048 },
  yd: { category: "length", factor: 0.9144 },
  mi: { category: "length", factor: 1609.344 },
  g: { category: "mass", factor: 0.001 },
  kg: { category: "mass", factor: 1 },
  lb: { category: "mass", factor: 0.45359237 },
  oz: { category: "mass", factor: 0.028349523125 },
  t: { category: "mass", factor: 1000 },
  ml: { category: "volume", factor: 0.001 },
  l: { category: "volume", factor: 1 },
  gal: { category: "volume", factor: 3.785411784 },
  cup: { category: "volume", factor: 0.2365882365 },
  b: { category: "data", factor: 1 },
  kb: { category: "data", factor: 1000 },
  mb: { category: "data", factor: 1000000 },
  gb: { category: "data", factor: 1000000000 },
  tb: { category: "data", factor: 1000000000000 },
  kib: { category: "data", factor: 1024 },
  mib: { category: "data", factor: 1048576 },
  gib: { category: "data", factor: 1073741824 },
};

const UNIT_ALIASES: Record<string, string> = {
  millimeter: "mm", millimeters: "mm", millimetre: "mm", millimetres: "mm",
  centimeter: "cm", centimeters: "cm", centimetre: "cm", centimetres: "cm",
  meter: "m", meters: "m", metre: "m", metres: "m",
  kilometer: "km", kilometers: "km", kilometre: "km", kilometres: "km",
  inch: "in", inches: "in", foot: "ft", feet: "ft", yard: "yd", yards: "yd", mile: "mi", miles: "mi",
  gram: "g", grams: "g", kilogram: "kg", kilograms: "kg",
  pound: "lb", pounds: "lb", lbs: "lb", ounce: "oz", ounces: "oz",
  tonne: "t", tonnes: "t", ton: "t", tons: "t",
  milliliter: "ml", milliliters: "ml", millilitre: "ml", millilitres: "ml",
  liter: "l", liters: "l", litre: "l", litres: "l",
  gallon: "gal", gallons: "gal", cups: "cup",
  byte: "b", bytes: "b", kilobyte: "kb", kilobytes: "kb",
  megabyte: "mb", megabytes: "mb", gigabyte: "gb", gigabytes: "gb",
  terabyte: "tb", terabytes: "tb", kibibyte: "kib", kibibytes: "kib",
  mebibyte: "mib", mebibytes: "mib", gibibyte: "gib", gibibytes: "gib",
  celcius: "c", celsius: "c", centigrade: "c", fahrenheit: "f", kelvin: "k",
};

function canonicalUnit(raw: string): string {
  const key = String(raw ?? "").trim().toLowerCase();
  return UNIT_ALIASES[key] ?? key;
}

const TEMP_UNITS = new Set(["c", "f", "k"]);

function toCelsius(v: number, unit: string): number {
  if (unit === "f") return ((v - 32) * 5) / 9;
  if (unit === "k") return v - 273.15;
  return v;
}

function fromCelsius(v: number, unit: string): number {
  if (unit === "f") return (v * 9) / 5 + 32;
  if (unit === "k") return v + 273.15;
  return v;
}

export type UnitConversion = { value: number; from: string; to: string; category: string };

export function convertUnits(value: number, fromRaw: string, toRaw: string): UnitConversion {
  if (!Number.isFinite(value)) throw new Error("Value must be a finite number");
  const from = canonicalUnit(fromRaw);
  const to = canonicalUnit(toRaw);
  if (TEMP_UNITS.has(from) || TEMP_UNITS.has(to)) {
    if (!TEMP_UNITS.has(from) || !TEMP_UNITS.has(to)) {
      throw new Error(`Cannot convert ${fromRaw} to ${toRaw}: temperature and non-temperature units differ`);
    }
    const out = fromCelsius(toCelsius(value, from), to);
    return { value: Math.round(out * 1000000) / 1000000, from, to, category: "temperature" };
  }
  const a = UNIT_FACTORS[from];
  const b = UNIT_FACTORS[to];
  if (!a) throw new Error(`Unknown unit "${fromRaw}". Supported units: ${Object.keys(UNIT_FACTORS).join(", ")}, plus c/f/k for temperature`);
  if (!b) throw new Error(`Unknown unit "${toRaw}". Supported units: ${Object.keys(UNIT_FACTORS).join(", ")}, plus c/f/k for temperature`);
  if (a.category !== b.category) throw new Error(`Cannot convert ${fromRaw} (${a.category}) to ${toRaw} (${b.category})`);
  const out = (value * a.factor) / b.factor;
  return { value: Math.round(out * 1000000) / 1000000, from, to, category: a.category };
}

export type JsonFormatMode = "pretty" | "minify" | "validate";

export function formatJson(text: string, mode: JsonFormatMode): { valid: boolean; mode: JsonFormatMode; output?: string; error?: string } {
  try {
    const v: unknown = JSON.parse(text);
    if (mode === "pretty") return { valid: true, mode, output: JSON.stringify(v, null, 2) };
    if (mode === "minify") return { valid: true, mode, output: JSON.stringify(v) };
    return { valid: true, mode };
  } catch (e) {
    return { valid: false, mode, error: e instanceof Error ? e.message : String(e) };
  }
}

export type TextStats = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  readingTimeMinutes: number;
};

export function textStats(text: string): TextStats {
  const t = String(text ?? "");
  const words = t.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  const sentences = t.split(/[.!?؟]+/).map((s) => s.trim()).filter(Boolean).length;
  const paragraphs = t.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).length;
  return {
    words,
    characters: t.length,
    charactersNoSpaces: t.replace(/\s/g, "").length,
    sentences: words ? Math.max(sentences, 1) : 0,
    paragraphs,
    readingTimeMinutes: Math.round((words / 200) * 10) / 10,
  };
}

export function slugify(text: string): string {
  const folded = String(text ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, "")
    .toLowerCase();
  const slug = folded
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
    .replace(/-{2,}/g, "-");
  return slug.slice(0, 120).replace(/-+$/, "");
}
