#!/usr/bin/env node
"use strict";

// Memory-bounded JMdict importer. Parses one <entry> at a time and writes JSONL.
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { XMLParser } = require("fast-xml-parser");
const { Readable } = require("node:stream");
const { StringDecoder } = require("node:string_decoder");
const { once } = require("node:events");
const { finished } = require("node:stream/promises");

const SOURCE_URL = "https://www.edrdg.org/pub/Nihongo/JMdict_e.gz";
const OUTPUT = path.join(__dirname, "..", "data", "jmdict.jsonl");

function asArray(value) { return value == null ? [] : Array.isArray(value) ? value : [value]; }
function decodeXmlBuiltins(value) {
  return String(value)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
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

async function sourceStream() {
  const local = process.argv[2];
  if (local) {
    const input = fs.createReadStream(path.resolve(local));
    return local.endsWith(".gz") ? input.pipe(zlib.createGunzip()) : input;
  }
  console.log("正在以串流方式下載 JMdict……");
  const response = await fetch(SOURCE_URL, { redirect: "follow" });
  if (!response.ok) throw new Error("下載失敗，HTTP " + response.status);
  const body = Readable.fromWeb(response.body);
  return body.pipe(zlib.createGunzip());
}

function convertEntry(entry) {
  const parsed = new XMLParser({
    ignoreAttributes: true, parseTagValue: false, trimValues: true,
    processEntities: false,
    isArray: name => ["k_ele","r_ele","sense","pos","gloss"].includes(name)
  }).parse("<JMdict>" + entry + "</JMdict>");
  const item = asArray(parsed?.JMdict?.entry)[0];
  if (!item) return null;
  const kanji = asArray(item.k_ele).map(x => textOf(x.keb)).filter(Boolean);
  const readings = asArray(item.r_ele).map(x => textOf(x.reb)).filter(Boolean);
  const senses = asArray(item.sense);
  const glosses = senses.flatMap(s => asArray(s.gloss).map(textOf)).filter(Boolean);
  const pos = [...new Set(senses.flatMap(s => asArray(s.pos).map(textOf).filter(Boolean).map(decodePos)))];
  const word = kanji[0] || readings[0];
  if (!word || !glosses.length) return null;
  return {
    id: "jmdict-" + String(item.ent_seq || word),
    word, forms: [...new Set(kanji)],
    reading: readings[0] || word, readings: [...new Set(readings)],
    meaningZh: null, meaningEn: [...new Set(glosses)],
    partOfSpeech: pos, jlptLevel: null,
    levelSource: "未分級：JMdict 不提供官方 JLPT 級別",
    examples: [], source: "JMdict / EDRDG", sourceLicense: "CC BY-SA 4.0"
  };
}

async function main() {
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  const temp = OUTPUT + ".tmp";
  const out = fs.createWriteStream(temp, { encoding: "utf8" });
  const input = await sourceStream();
  let pending = "";
  const decoder = new StringDecoder("utf8");
  let count = 0;
  let first = true;
  try {
    for await (const chunk of input) {
      pending += decoder.write(chunk);
      let start;
      while ((start = pending.indexOf("<entry>")) !== -1) {
        const end = pending.indexOf("</entry>", start);
        if (end === -1) {
          pending = pending.slice(start);
          break;
        }
        const rawEntry = pending.slice(start, end + 8);
        const row = convertEntry(rawEntry);
        if (row) {
          const line = (first ? "" : "\n") + JSON.stringify(row);
          if (!out.write(line)) await once(out, "drain");
          first = false;
          count++;
          if (count % 10000 === 0) console.log("已處理 " + count + " 筆詞條");
        }
        pending = pending.slice(end + 8);
      }
      // Discard DTD/header and whitespace; retain only a possible partial tag.
      if (pending.length > 64 && !pending.includes("<entry")) pending = pending.slice(-16);
    }
    pending += decoder.end();
    out.end();
    await finished(out);
    fs.renameSync(temp, OUTPUT);
    fs.writeFileSync(path.join(__dirname, "..", "data", "jmdict-meta.json"), JSON.stringify({
      name: "JMdict vocabulary import",
      source: SOURCE_URL,
      sourceName: "Electronic Dictionary Research and Development Group (EDRDG)",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://www.edrdg.org/edrdg/licence.html",
      importedAt: new Date().toISOString(),
      entryCount: count,
      format: "JSON Lines (one entry per line)",
      notes: ["English glosses are source data; Traditional Chinese meanings require editorial translation and review.", "JLPT levels are intentionally unassigned.", "Numeric XML character references are decoded during import."]
    }, null, 2));
    console.log("匯入完成：" + count + " 筆詞條");
    console.log("輸出位置：" + OUTPUT);
  } catch (error) {
    out.destroy();
    try { fs.unlinkSync(temp); } catch {}
    throw error;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
