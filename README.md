# ことばバトル — 好友即時對戰版

這是一個可部署到公開網址的手機友善日文單字對戰網站。使用 Node.js、Express 與 Socket.IO。

## 本機測試
1. 安裝 Node.js 18 或更新版本。
2. 在此資料夾執行 `npm install`
3. 執行 `npm start`
4. 瀏覽器開啟 `http://localhost:3000`

## 部署成朋友也能打開的網址（Render）
1. 將整個資料夾上傳到自己的 GitHub repository。
2. 登入 Render，選擇 New → Web Service，連接該 repository。
3. Runtime 選 Node；Build Command 填 `npm install`；Start Command 填 `npm start`。
4. 部署完成後，Render 會提供 `https://....onrender.com` 網址。
5. 把網址傳給朋友。雙方用手機 Safari / Chrome 開啟即可建立房間、輸入代碼對戰。

## 遊戲規則
- 房間最多 2 人；房主建立房間後分享 4 碼代碼。
- 房主選擇 N1–N5 難度並開始 90 秒對戰。
- 兩位玩家各自答題，答對會即時扣除對手 HP。
- 連續答對會增加傷害；HP 歸零或時間結束時結算。
- 目前題庫為可玩原型用的示範題，每級 12 題。正式公開前建議擴充並校對題庫。

## 注意
本專案需要部署到支援長連線 WebSocket 的 Node 主機，單靠一個 HTML 檔無法實現跨網路即時多人同步。Render 免費服務可能在閒置後休眠，首次開啟會稍慢。
