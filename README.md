# Kotoba Battle｜日文單字好友對戰

手機優先的雙人即時日文單字對戰網站，使用 Node.js、Express 與 Socket.IO。

## 目前版本功能
- 建立房間與輸入房間代碼加入（每場最多 2 人）
- JLPT N1～N5 難度選擇
- 90 秒即時對戰、血量、連擊、傷害與結算
- 題目漢字／假名顯示切換：關閉漢字時以假名顯示
- 日文發音按鈕：使用瀏覽器內建 SpeechSynthesis 日語語音（ja-JP）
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
- Node 環境

## 更新既有 Render 網站
將更新後的 `public/index.html` 上傳並提交到 GitHub 的 `public` 資料夾。若只改前端，Render 通常會在 GitHub commit 後自動重新部署。

## 注意
- 目前內建的是每個 JLPT 級別少量示範單字，並非完整或官方認證的 JLPT 詞彙清單；正式上線前應擴充並校對詞彙。
- 發音由使用者裝置／瀏覽器的日語語音提供。若沒有聲音，請確認裝置音量、靜音設定及日語語音是否可用；不同瀏覽器的聲音可能不同。
- 目前房間與對戰是即時功能，伺服器重啟後房間會清空。尚未加入正式帳號、永久戰績、好友名單、排位與排行榜資料庫。
