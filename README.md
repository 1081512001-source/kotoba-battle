# Kotoba Quest｜日文學習與好友對戰（第一階段）

手機優先的日文單字學習與雙人即時對戰網站，使用 Node.js、Express 與 Socket.IO。

## 第一階段新增
- 單字圖鑑頁面，可依 N5～N1 篩選。
- 可搜尋日文漢字、假名讀音及中文意思。
- 單字資料由伺服器 `/api/vocab` 提供，與對戰題庫共用同一份資料。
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
- Build Command：`npm install`
- Start Command：`npm start`

## 更新既有 Render 網站
解壓縮本專案，將 `server.js`、`package.json`、`README.md` 和 `public/index.html` 更新至 GitHub 對應位置，再提交 commit。Render 若已設定自動部署，會在 commit 後重新部署。

## 詞庫說明
目前每個 JLPT 級別各有 12 個示範單字，共 60 個。它不是官方完整 JLPT 詞彙清單，也沒有擅自複製第三方辭典內容。後續擴充時應採用可合法使用、可校對的詞彙資料來源。
