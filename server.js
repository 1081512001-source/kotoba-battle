const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const fs = require("fs");
const readline = require("readline");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_, res) => res.json({ ok: true }));

// Public vocabulary endpoint. The current JLPT labels are provisional study
// categories, not an official JLPT vocabulary list. Example sentences below
// are original Kotoba Battle examples, not copied from third-party dictionaries.
app.get("/api/vocab", async (req, res) => {
  const q = String(req.query.q || "").trim().toLocaleLowerCase();
  const selectedLevel = String(req.query.level || "ALL").toUpperCase();
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || "50", 10) || 50));
  const file = path.join(__dirname, "data", "jmdict.jsonl");
  const hasImport = fs.existsSync(file);
  const words = [];
  let total = 0;
  const seenEditorialKeys = new Set();
  // Editorial overrides are human-reviewed Traditional Chinese entries and original examples.
  let editorialEntries = {};
  try {
    const editorialPath = path.join(__dirname, "data", "editorial-overrides.json");
    editorialEntries = JSON.parse(fs.readFileSync(editorialPath, "utf8")).entries || {};
  } catch (error) {
    console.warn("Editorial vocabulary file unavailable:", error.message);
  }
  const enrichMeaning = item => {
    const forms = [...new Set([...(item.forms || []), item.word].filter(Boolean))];
    const readings = [...new Set([...(item.readings || []), item.reading].filter(Boolean))];
    let editorial = null;
    for (const form of forms) {
      for (const reading of readings) {
        editorial = editorialEntries[form + "|" + reading];
        if (editorial) break;
      }
      if (editorial) break;
    }
    if (editorial) {
      item.meaningZh = editorial.meaningZh;
      item.partOfSpeech = editorial.partOfSpeech;
      item.examples = editorial.examples;
      item.meaningZhStatus = "已人工整理（Kotoba Battle）";
    }
    return item;
  };
  const matches = item => {
    if (selectedLevel !== "ALL" && selectedLevel !== (item.jlptLevel || "UNCLASSIFIED")) return false;
    const fields = [item.word,item.reading,item.meaningZh,...(item.forms||[]),...(item.readings||[]),...(item.meaningEn||[]),...(item.partOfSpeech||[])];
    return !q || fields.some(v => String(v||"").toLocaleLowerCase().includes(q));
  };
  if (hasImport) {
    const rl = readline.createInterface({input:fs.createReadStream(file,{encoding:"utf8"}),crlfDelay:Infinity});
    for await (const line of rl) {
      if (!line.trim()) continue;
      let item; try { item=JSON.parse(line); } catch { continue; }
      item = enrichMeaning(item);
      const itemForms = [...new Set([...(item.forms || []), item.word].filter(Boolean))];
      const itemReadings = [...new Set([...(item.readings || []), item.reading].filter(Boolean))];
      for (const form of itemForms) for (const reading of itemReadings) seenEditorialKeys.add(form + "|" + reading);
      if (!matches(item)) continue;
      total++;
      if (total>(page-1)*limit && words.length<limit) words.push({...item,level:item.jlptLevel||"UNCLASSIFIED",meaning:item.meaningZh||"",meaningZhStatus:item.meaningZhStatus||(item.meaningZh?"已整理":"待繁體中文翻譯與校對")});
    }
  } else {
    const filtered=getVocabularyRows().map(enrichMeaning).filter(matches);
    total=filtered.length;
    words.push(...filtered.slice((page-1)*limit,page*limit));
    for (const item of filtered) {
      const forms = [...new Set([...(item.forms || []), item.word].filter(Boolean))];
      const readings = [...new Set([...(item.readings || []), item.reading].filter(Boolean))];
      for (const form of forms) for (const reading of readings) seenEditorialKeys.add(form + "|" + reading);
    }
  }
  // Ensure every hand-curated entry is searchable even when the upstream JMdict
  // import omits symbols or uncommon forms that have no matching source record.
  const editorialOnly = [];
  for (const [key, editorial] of Object.entries(editorialEntries)) {
    if (seenEditorialKeys.has(key)) continue;
    const splitAt = key.indexOf("|");
    if (splitAt < 0) continue;
    const word = key.slice(0, splitAt);
    const reading = key.slice(splitAt + 1);
    const item = {
      id: "editorial-" + encodeURIComponent(key), word, reading,
      forms: [word], readings: [reading], meaningZh: editorial.meaningZh,
      meaningEn: [], partOfSpeech: editorial.partOfSpeech || [],
      jlptLevel: null, level: "UNCLASSIFIED",
      levelSource: "人工整理詞條；未指定 JLPT 等級",
      examples: editorial.examples || [],
      meaningZhStatus: "已人工整理（Kotoba Battle）",
      source: "Kotoba Battle 編輯詞條"
    };
    if (matches(item)) editorialOnly.push(item);
  }
  total += editorialOnly.length;
  const offset = (page - 1) * limit;
  if (offset < total - editorialOnly.length) {
    const alreadyOnPage = words.length;
    const remainingSlots = Math.max(0, limit - alreadyOnPage);
    words.push(...editorialOnly.slice(0, remainingSlots));
  } else {
    const editorialOffset = Math.max(0, offset - (total - editorialOnly.length));
    words.push(...editorialOnly.slice(editorialOffset, editorialOffset + Math.max(0, limit - words.length)));
  }
  const metaPath=path.join(__dirname,"data","jmdict-meta.json");
  let meta=null; try { if(fs.existsSync(metaPath)) meta=JSON.parse(fs.readFileSync(metaPath,"utf8")); } catch {}
  const totalPages=Math.max(1,Math.ceil(total/limit));
  res.set("Cache-Control","no-store, no-cache, must-revalidate");
  res.json({total,allTotal:hasImport?(meta?.entryCount||total):getVocabularyRows().length,page,limit,totalPages,hasMore:page<totalPages,levels:["N5","N4","N3","N2","N1","UNCLASSIFIED"],words,dataNote:hasImport?"JMdict © James William Breen 與 EDRDG，依 CC BY-SA 4.0 使用。英文釋義為來源資料；繁體中文釋義需逐步翻譯校對。未分級詞條不代表 JLPT 等級。":"目前使用 60 個示範單字。尚未匯入 JMdict；示範級別不是官方 JLPT 詞表。"});
});

const rooms = new Map();
const BANK = {
N5:[
["食べる","たべる","吃","喝","睡覺","走路"],["飲む","のむ","喝","吃","買","看"],["学校","がっこう","學校","公司","車站","醫院"],["友達","ともだち","朋友","老師","家人","客人"],["大きい","おおきい","大的","小的","新的","舊的"],["昨日","きのう","昨天","今天","明天","上週"],["忙しい","いそがしい","忙碌的","寂寞的","安靜的","有趣的"],["駅","えき","車站","機場","銀行","超市"],["買う","かう","買","賣","借","還"],["美味しい","おいしい","好吃的","難吃的","漂亮的","昂貴的"],["家族","かぞく","家人","朋友","同事","鄰居"],["早い","はやい","早、快","慢","遠","近"]],
N4:[
["必要","ひつよう","必要","自由","方便","安全"],["相談","そうだん","商量、諮詢","預約","介紹","通知"],["経験","けいけん","經驗","計畫","機會","原因"],["特別","とくべつ","特別","普通","突然","充分"],["連絡","れんらく","聯絡","約定","解釋","確認"],["準備","じゅんび","準備","整理","打掃","練習"],["残念","ざんねん","遺憾、可惜","危險","安心","辛苦"],["十分","じゅうぶん","充分","一半","突然","大概"],["反対","はんたい","反對","同意","相同","親切"],["間違える","まちがえる","弄錯","記住","找到","選擇"],["続ける","つづける","繼續","停止","開始","改變"],["迎える","むかえる","迎接","送走","離開","拜訪"]],
N3:[
["曖昧","あいまい","模糊不清","明確","憤怒","開心"],["影響","えいきょう","影響","原因","結果","目的"],["維持","いじ","維持","破壞","改善","比較"],["余裕","よゆう","餘裕、從容","壓力","困難","責任"],["判断","はんだん","判斷","拒絕","解決","報告"],["状況","じょうきょう","情況","方法","規則","習慣"],["疑う","うたがう","懷疑","相信","感謝","期待"],["豊か","ゆたか","豐富、富裕","貧窮","嚴格","普通"],["避ける","さける","避開","接受","靠近","邀請"],["比較","ひかく","比較","競爭","合作","確認"],["態度","たいど","態度","速度","程度","溫度"],["貴重","きちょう","珍貴","普通","危險","複雜"]],
N2:[
["促進","そくしん","促進","阻止","延遲","縮小"],["妥当","だとう","妥當、合理","勉強","曖昧","危險"],["著しい","いちじるしい","顯著的","微弱的","普通的","短暫的"],["懸命","けんめい","拼命、努力","隨便","冷靜","消極"],["把握","はあく","掌握、理解","放棄","隱藏","混淆"],["慎重","しんちょう","慎重","大膽","急躁","樂觀"],["円滑","えんかつ","順利、圓滑","困難","突然","不安"],["該当","がいとう","符合","相反","無關","多餘"],["携わる","たずさわる","參與、從事","逃避","反對","依賴"],["著者","ちょしゃ","作者","讀者","編輯","譯者"],["補う","おぎなう","補足、彌補","減少","拒絕","打破"],["見込み","みこみ","預期、可能性","回憶","規定","誤解"]],
N1:[
["顕著","けんちょ","顯著","隱密","曖昧","平凡"],["懸念","けねん","擔憂、掛念","確信","期待","滿足"],["踏襲","とうしゅう","沿襲、承襲","革新","廢除","批判"],["逸脱","いつだつ","脫離、偏離","遵守","融合","集中"],["脆弱","ぜいじゃく","脆弱","堅固","敏捷","寬廣"],["是正","ぜせい","改正、糾正","維持","隱瞞","擴大"],["緩和","かんわ","緩和","強化","激化","禁止"],["顧みる","かえりみる","回顧、反省","展望","忽略","模仿"],["おろそか","おろそか","疏忽、怠慢","仔細","誠實","謹慎"],["払拭","ふっしょく","消除","保留","擴散","累積"],["拮抗","きっこう","勢均力敵","一面倒","妥協","衝突"],["抜本的","ばっぽんてき","根本性的","表面的","暫時的","局部的"]]
};

function getVocabularyRows() {
  return Object.entries(BANK).flatMap(([level, rows]) => rows.map(([word, reading, meaning]) => ({
    id: level + "-" + word, level, word, reading, meaning, meaningZh: meaning,
    meaningEn: [], partOfSpeech: ["詞性待補充"],
    levelSource: "暫定學習分類，非官方 JLPT 詞表",
    examples: [{ japanese: "「" + word + "」という言葉の意味を辞書で調べました。", chinese: "我查了「" + word + "」這個詞的意思。", source: "Kotoba Battle 原創示範例句" }]
  })));
}

function code(){ return Math.random().toString(36).slice(2,6).toUpperCase(); }
function publicRoom(r){ return {code:r.code, level:r.level, status:r.status, players:[...r.players.values()].map(p=>({id:p.id,name:p.name,hp:p.hp,ready:p.ready,correct:p.correct,answered:p.answered}))}; }
function emitRoom(r){ io.to(r.code).emit("room:update", publicRoom(r)); }
function questionFor(level, used){
  const list=BANK[level]; let indexes=list.map((_,i)=>i).filter(i=>!used.includes(i));
  if(!indexes.length){used.length=0;indexes=list.map((_,i)=>i);}
  const idx=indexes[Math.floor(Math.random()*indexes.length)]; used.push(idx);
  const row=list[idx]; const choices=[row[2],...row.slice(3)].sort(()=>Math.random()-.5);
  return {word:row[0],reading:row[1],answer:row[2],choices};
}
function startRound(r){
  r.status="playing"; r.startedAt=Date.now(); r.endsAt=Date.now()+90000;
  r.players.forEach(p=>{p.hp=100;p.correct=0;p.answered=0;p.combo=0;p.used=[];p.question=questionFor(r.level,p.used);p.locked=false;});
  io.to(r.code).emit("game:start",{duration:90,level:r.level});
  r.players.forEach(p=>io.to(p.id).emit("question",p.question));
  emitRoom(r);
  clearInterval(r.tick);
  r.tick=setInterval(()=>{
    const left=Math.max(0,Math.ceil((r.endsAt-Date.now())/1000));
    io.to(r.code).emit("timer",left);
    if(left<=0) finish(r,"time");
  },500);
}
function finish(r,reason){
  if(r.status!=="playing") return;
  r.status="finished";clearInterval(r.tick);
  const arr=[...r.players.values()];
  const winner=arr.length<2?null:(arr[0].hp===arr[1].hp?null:arr[0].hp>arr[1].hp?arr[0].id:arr[1].id);
  io.to(r.code).emit("game:over",{reason,winner,players:arr.map(p=>({id:p.id,name:p.name,hp:p.hp,correct:p.correct,answered:p.answered}))});
  emitRoom(r);
}
io.on("connection",socket=>{
  socket.on("room:create",({name,level},cb)=>{
    level=BANK[level]?level:"N3"; let c;do{c=code()}while(rooms.has(c));
    const r={code:c,level,status:"waiting",players:new Map(),tick:null};
    const p={id:socket.id,name:String(name||"玩家1").slice(0,12),hp:100,ready:true,correct:0,answered:0,combo:0,used:[]};
    r.players.set(socket.id,p);rooms.set(c,r);socket.join(c);socket.data.room=c;
    cb({ok:true,room:publicRoom(r),you:socket.id});
  });
  socket.on("room:join",({name,code:c},cb)=>{
    c=String(c||"").trim().toUpperCase();const r=rooms.get(c);
    if(!r)return cb({ok:false,error:"找不到這個房間，請確認房間代碼。"});
    if(r.status!=="waiting")return cb({ok:false,error:"這場對戰已經開始或結束。"});
    if(r.players.size>=2)return cb({ok:false,error:"房間已滿，最多兩位玩家。"});
    const p={id:socket.id,name:String(name||"玩家2").slice(0,12),hp:100,ready:true,correct:0,answered:0,combo:0,used:[]};
    r.players.set(socket.id,p);socket.join(c);socket.data.room=c;
    cb({ok:true,room:publicRoom(r),you:socket.id});emitRoom(r);
    if(r.players.size===2)io.to(c).emit("room:ready");
  });
  socket.on("game:begin",()=>{
    const r=rooms.get(socket.data.room);if(!r||r.status!=="waiting"||r.players.size!==2)return;
    if([...r.players.values()][0].id!==socket.id)return;
    startRound(r);
  });
  socket.on("answer",(choice)=>{
    const r=rooms.get(socket.data.room);if(!r||r.status!=="playing")return;
    const p=r.players.get(socket.id);if(!p||p.locked)return;
    p.locked=true;p.answered++;
    const right=choice===p.question.answer;
    let hit=0;
    if(right){p.correct++;p.combo++;hit=Math.min(30,10+Math.max(0,p.combo-1)*3);
      const enemy=[...r.players.values()].find(x=>x.id!==p.id);
      if(enemy)enemy.hp=Math.max(0,enemy.hp-hit);
    }else p.combo=0;
    socket.emit("answer:result",{right,answer:p.question.answer,hit,combo:p.combo});
    emitRoom(r);
    const players=[...r.players.values()];
    if(players.some(x=>x.hp<=0)){finish(r,"knockout");return;}
    setTimeout(()=>{
      if(r.status!=="playing")return;
      p.question=questionFor(r.level,p.used);p.locked=false;
      io.to(p.id).emit("question",p.question);
    },700);
  });
  socket.on("disconnect",()=>{
    const c=socket.data.room;const r=rooms.get(c);if(!r)return;
    const wasPlaying=r.status==="playing";r.players.delete(socket.id);
    if(wasPlaying){io.to(c).emit("opponent:left");finish(r,"disconnect");}
    else emitRoom(r);
    if(r.players.size===0){clearInterval(r.tick);rooms.delete(c);}
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("Kotoba Battle running on port "+PORT));
