#!/usr/bin/env node
"use strict";

// Validate imported JSONL and hand-edited Traditional Chinese entries without
// loading the complete vocabulary into memory.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");

const dataDir = path.join(__dirname, "..", "data");
const vocabPath = path.join(dataDir, "jmdict.jsonl");
const editorialPath = path.join(dataDir, "editorial-overrides.json");

async function main() {
  if (!fs.existsSync(vocabPath)) {
    console.error("找不到 data/jmdict.jsonl。請先執行 npm run import:jmdict。");
    process.exitCode = 1;
    return;
  }

  let total = 0;
  let invalidJson = 0;
  let missingWord = 0;
  let missingReading = 0;
  let missingEnglishGloss = 0;
  let missingPos = 0;
  const seenIds = new Set();

  const input = readline.createInterface({
    input: fs.createReadStream(vocabPath, { encoding: "utf8" }),
    crlfDelay: Infinity
  });

  for await (const line of input) {
    if (!line.trim()) continue;
    let item;
    try { item = JSON.parse(line); }
    catch { invalidJson++; continue; }
    total++;
    if (!item.word) missingWord++;
    if (!item.reading) missingReading++;
    if (!Array.isArray(item.meaningEn) || !item.meaningEn.length) missingEnglishGloss++;
    if (!Array.isArray(item.partOfSpeech) || !item.partOfSpeech.length) missingPos++;
    if (item.id) {
      if (seenIds.has(item.id)) console.warn("重複 ID：" + item.id);
      seenIds.add(item.id);
    }
  }

  let editorialCount = 0;
  let editorialProblems = 0;
  if (fs.existsSync(editorialPath)) {
    const editorial = JSON.parse(fs.readFileSync(editorialPath, "utf8"));
    for (const [key, entry] of Object.entries(editorial.entries || {})) {
      editorialCount++;
      if (!key.includes("|") || !entry.meaningZh ||
          !Array.isArray(entry.partOfSpeech) || !entry.partOfSpeech.length ||
          !Array.isArray(entry.examples) || !entry.examples.length ||
          entry.examples.some(ex => !ex.japanese || !ex.chinese || !ex.source)) {
        editorialProblems++;
        console.warn("人工整理詞條欄位不完整：" + key);
      }
    }
  }

  console.log("詞庫檢查完成");
  console.log("JMdict 詞條：" + total);
  console.log("JSON 格式錯誤：" + invalidJson);
  console.log("缺少詞頭／讀音／英文原始釋義／詞性：" +
    [missingWord, missingReading, missingEnglishGloss, missingPos].join(" / "));
  console.log("人工整理詞條：" + editorialCount);
  console.log("人工整理欄位錯誤：" + editorialProblems);

  if (invalidJson || missingWord || missingReading || editorialProblems) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
