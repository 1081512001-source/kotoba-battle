#!/usr/bin/env node
"use strict";

// Import the official EDRDG JMdict English XML distribution.
// Usage: npm run import:jmdict
//    or: node scripts/import-jmdict.js ./JMdict_e.gz
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { XMLParser } = require("fast-xml-parser");

const SOURCE_URL = "https://www.edrdg.org/pub/Nihongo/JMdict_e.gz";
const OUTPUT = path.join(__dirname, "..", "data", "jmdict.json");

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}
function decodeXmlBuiltins(value) {
  return String(value)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function textOf(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return decodeXmlBuiltins(value);
  if (typeof value === "object" && "#text" in value) return decodeXmlBuiltins(value["#text"]);
  return "";
}
function decodePos(code) {
  const map = {
    "&n;":"名詞", "&n-adv;":"名詞（副詞用法）", "&n-pr;":"專有名詞",
    "&n-t;":"時刻名詞", "&n-suf;":"名詞（接尾）", "&n-pref;":"名詞（接頭）",
    "&v1;":"一段動詞", "&v1-s;":"一段動詞（特殊）", "&v5u;":"五段動詞（う）",
    "&v5k;":"五段動詞（く）", "&v5g;":"五段動詞（ぐ）", "&v5s;":"五段動詞（す）",
    "&v5t;":"五段動詞（つ）", "&v5n;":"五段動詞（ぬ）", "&v5b;":"五段動詞（ぶ）",
    "&v5m;":"五段動詞（む）", "&v5r;":"五段動詞（る）", "&vs;":"する動詞",
    "&vk;":"くる動詞", "&adj-i;":"い形容詞", "&adj-na;":"な形容詞",
    "&adj-no;":"連體詞", "&adj-t;":"形容動詞", "&adv;":"副詞",
    "&adv-to;":"と副詞", "&aux;":"助動詞", "&aux-v;":"助動詞",
    "&prt;":"助詞", "&conj;":"接續詞", "&exp;":"表現", "&int;":"感動詞",
    "&pref;":"接頭詞", "&suf;":"接尾詞", "&ctr;":"助數詞", "&pn;":"代名詞",
    "&unc;":"未分類"
  };
  return map[code] || code.replace(/[&;]/g, "");
}
async function obtainSource() {
  const supplied = process.argv[2];
  if (supplied) {
    const file = path.resolve(supplied);
    if (!fs.existsSync(file)) throw new Error("找不到來源檔案：" + file);
    return fs.readFileSync(file);
  }
  console.log("正在從 EDRDG 官方伺服器下載 JMdict_e.gz……");
  const response = await fetch(SOURCE_URL, { redirect: "follow" });
  if (!response.ok) throw new Error("下載失敗，HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}
async function main() {
  const raw = await obtainSource();
  const xml = raw[0] === 0x1f && raw[1] === 0x8b ? zlib.gunzipSync(raw).toString("utf8") : raw.toString("utf8");
  const parser = new XMLParser({
    ignoreAttributes: true,
    parseTagValue: false,
    trimValues: true,
    // JMdict has a large DTD with many named entities. Disable entity expansion
    // to avoid the parser's 100,000-character expansion cap. Decode only XML
    // built-ins and numeric references in textOf(); JMdict POS entities such as
    // &n; remain literal and are translated safely by decodePos().
    processEntities: false,
    isArray: (name) => ["entry","k_ele","r_ele","sense","pos","gloss","ke_inf","re_inf","misc","field","dial"].includes(name)
  });
  const parsed = parser.parse(xml);
  const entries = asArray(parsed?.JMdict?.entry);
  if (!entries.length) throw new Error("無法讀取 JMdict XML，請確認下載檔案格式。");

  const words = [];
  for (const entry of entries) {
    const kanji = asArray(entry.k_ele).map(x => textOf(x.keb)).filter(Boolean);
    const readings = asArray(entry.r_ele).map(x => textOf(x.reb)).filter(Boolean);
    const senses = asArray(entry.sense);
    const glosses = senses.flatMap(s => asArray(s.gloss).map(textOf)).filter(Boolean);
    const pos = [...new Set(senses.flatMap(s => asArray(s.pos).map(textOf).filter(Boolean).map(decodePos)))];
    const primaryWord = kanji[0] || readings[0];
    const primaryReading = readings[0] || primaryWord;
    if (!primaryWord || !glosses.length) continue;
    words.push({
      id: "jmdict-" + String(entry.ent_seq || words.length + 1),
      word: primaryWord,
      forms: [...new Set(kanji)],
      reading: primaryReading,
      readings: [...new Set(readings)],
      meaningZh: null,
      meaningEn: [...new Set(glosses)],
      partOfSpeech: pos,
      jlptLevel: null,
      levelSource: "未分級：JMdict 不提供官方 JLPT 級別",
      examples: [],
      source: "JMdict / EDRDG",
      sourceLicense: "CC BY-SA 4.0"
    });
  }

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  const dataset = {
    meta: {
      name: "JMdict English vocabulary import",
      source: SOURCE_URL,
      sourceName: "Electronic Dictionary Research and Development Group (EDRDG)",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://www.edrdg.org/edrdg/licence.html",
      importedAt: new Date().toISOString(),
      entryCount: words.length,
      notes: [
        "English glosses are source data; Traditional Chinese meanings require editorial translation and review.",
        "JLPT levels are intentionally null because this source does not provide official JLPT vocabulary levels.",
        "Derived dictionary data must retain EDRDG attribution and comply with CC BY-SA 4.0."
      ]
    },
    words
  };
  fs.writeFileSync(OUTPUT, JSON.stringify(dataset), "utf8");
  console.log("匯入完成：" + words.length + " 筆詞條");
  console.log("輸出位置：" + OUTPUT);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
