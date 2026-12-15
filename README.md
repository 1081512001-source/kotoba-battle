# Kotoba Quest｜日文學習與好友對戰（第一階段）

手機優先的日文單字學習與雙人即時對戰網站，使用 Node.js、Express 與 Socket.IO。

## 第一階段新增
- 單字圖鑑頁面，可依 N5～N1 暫定學習分類篩選。
- 可搜尋日文漢字、假名讀音及中文意思。
- 點擊單字可展開詳細資訊與原創示範例句、中文翻譯。
- `/api/vocab` 支援關鍵字與等級篩選，與對戰題庫共用單字來源。
- 明確標示詞性待補充及暫定級別，避免誤稱為官方完整 JLPT 詞表。
- 手機版搜尋與清單排版。

## 原有好友對戰功能保留
- 建立房間與輸入房間代碼加入（每場最多 2 人）
- JLPT N1～N5 難度選擇
- 90 秒即時對戰、血量、連擊、傷害與結算
- 題目漢字／假名顯示切換
- 使用瀏覽器內建 SpeechSynthesis 播放日語發音
- 手機、平板、桌面自適應版面

## 本機執行
```bash
npm install
npm start
```
開啟 `http://localhost:3000`。

## Render 部署
- Build Command：`npm install && npm run import:jmdict`
- Start Command：`npm start`

## 更新既有 Render 網站
解壓縮本專案，將 `server.js`、`package.json`、`README.md` 和 `public/index.html` 更新至 GitHub 對應位置，再提交 commit。Render 若已設定自動部署，會在 commit 後重新部署。

## 詞庫說明
目前每個 JLPT 級別各有 12 個示範單字，共 60 個。它不是官方完整 JLPT 詞彙清單，也沒有擅自複製第三方辭典內容。後續擴充時應採用可合法使用、可校對的詞彙資料來源。


## 詞庫與授權規劃
- 目前保留 60 個內建示範單字；各級標籤僅為暫定學習分類，並非官方 JLPT 完整詞表。
- 現階段例句為 Kotoba Battle 原創示範句，不複製第三方辭典內容。
- 後續擴充詞義時，規劃採用 EDRDG 的 JMdict 資料，並依 EDRDG 授權要求標示來源及保留相關權利聲明：https://www.edrdg.org/edrdg/licence.html
- 後續擴充例句時，規劃採用符合授權條件的 Tatoeba 句子；每筆句子須保留來源／作者及授權資訊，並遵守其 CC BY 2.0 FR 等適用條款：https://tatoeba.org/en/downloads
- 不會把未經授權的第三方網站文章、詞條解說或例句直接大量複製進本站。

## 大型詞庫匯入（JMdict）

本專案已加入 JMdict 匯入程式：

```bash
npm install
npm run import:jmdict
npm start
```

- 匯入程式：`scripts/import-jmdict.js`
- 預設從 EDRDG 官方下載 `JMdict_e.gz`，解析日文詞條、讀音、詞性代碼與英文釋義。
- 產生資料檔：`data/jmdict.jsonl`（JSON Lines，每行一筆詞條）及 `data/jmdict-meta.json`。此大型產物不需要手動貼進 HTML 或 `server.js`。
- 也可提供已下載的來源檔：`node scripts/import-jmdict.js ./JMdict_e.gz`
- `/api/vocab` 支援 `q`、`level`、`page`、`limit`；每頁預設 50 筆、最多 100 筆，前端可逐頁載入。
- 匯入後未分級詞條會標示「未分級」；不會把 JMdict 詞條冒充官方 JLPT N5～N1 分級。
- JMdict 英文版沒有繁體中文釋義，因此匯入資料的中文欄位先保持空白，網站會明確標示英文原始釋義及「繁體中文待翻譯與校對」。例句也不會憑空生成。

### Render 設定

若要讓 Render 在部署時建立詞庫，請到 Render 服務設定：

- **Build Command**：`npm install && npm run import:jmdict`
- **Start Command**：`npm start`

這個設定會在每次建置時從 EDRDG 下載當時的 JMdict 英文資料並產生 `data/jmdict.jsonl`。若上游下載服務暫時無法使用，該次建置可能失敗；可改用本機匯入後部署資料檔的方式。

### JMdict 授權與致謝

JMdict 詞庫由 Electronic Dictionary Research and Development Group（EDRDG）維護，資料依 EDRDG 的 CC BY-SA 4.0 條件使用。Kotoba Battle 不主張 JMdict 原始資料的著作權。任何重新散布或修改後的 JMdict 衍生詞庫，都必須保留來源標示並遵守相同或相容的 ShareAlike 授權。

來源專案：https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project

授權條款：https://www.edrdg.org/edrdg/licence.html

### 目前尚未完成

- JMdict 英文釋義尚未全面轉為自然、正確的繁體中文；網站會將未完成的詞條明確標示為待翻譯，不會把英文原文當成中文。仍需逐批翻譯與人工校對。
- 例句資料仍需另行匯入合法授權句子，並逐句保留作者及授權資訊。
- JMdict 本身不提供官方 JLPT 等級；分級功能需另找可驗證來源，否則保持未分級。
