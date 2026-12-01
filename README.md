# 車險續保通知

富邦產險南恩通訊處的車險續保工具。每位夥伴用自己的帳號登入，只能看到自己的客戶、到期總覽、站內提醒，以及可複製的 LINE 續保訊息。

## 技術

- Next.js、React、TypeScript、Tailwind CSS、shadcn/ui
- SQLite（Node.js 內建的 `node:sqlite`），資料檔在 `data/nanen.db`
- 密碼以 scrypt 雜湊，登入狀態存在 httpOnly cookie，工作階段 14 天

需要 Node.js 22 以上。

## 本機執行

```bash
npm install
npm run dev
```

瀏覽器開啟 [http://localhost:43123](http://localhost:43123)。

```bash
npm test
npm run lint
npm run build
npm start
```

第一次啟動、而且資料庫裡還沒有任何使用者時，會建立一位管理員。

## 初始管理員

帳號預設是 `admin`，可用環境變數 `ADMIN_USERNAME` 改掉。

密碼只在建立第一個使用者時決定，來源是環境變數 `INITIAL_ADMIN_PASSWORD`。沒有設定時，伺服器會產生一組隨機密碼，並只在日誌印出一次。請用那組密碼登入，立刻到「設定」變更。重新啟動不會再印出或重設密碼。

刪掉 `data/nanen.db` 會清空所有帳號與客戶，下次啟動會再建立管理員。

## 夥伴帳號

- 登入頁可以自行註冊夥伴帳號。若不想開放，設定 `ALLOW_SIGNUP=false`。
- 管理員可以在「夥伴帳號」建立帳號、重設密碼、調整角色。管理員看得到客戶人數，看不到其他夥伴的客戶內容。

## 環境變數

| 變數 | 說明 |
| --- | --- |
| `DATABASE_PATH` | SQLite 檔案路徑，預設 `data/nanen.db` |
| `ADMIN_USERNAME` | 第一個管理員帳號，預設 `admin` |
| `INITIAL_ADMIN_PASSWORD` | 第一個管理員的密碼。未設定時自動產生，並只寫進伺服器日誌一次 |
| `ALLOW_SIGNUP` | 設為 `false` 就關閉自行註冊 |
| `COOKIE_SECURE` | `true` 時 cookie 只走 HTTPS。放在反向代理後面且有 `x-forwarded-proto: https` 時也會自動開啟 |
| `REMINDER_WEBHOOK_URL` | 選用。客戶頁的「送出外部提醒」會 POST JSON（含續保訊息）到這個網址。沒設定時，站內提醒仍可使用 |

## 客戶資料

可以新增、修改、刪除、搜尋。CSV 可匯入、匯出，Excel 請用 UTF-8。範例檔在站內「匯入」或 `public/sample-clients.csv`。

標題列至少要有：客戶姓名、車牌、到期日。日期可寫 `2026-12-31`、`2026/12/31` 或 `民國115年12月31日`。

匯入只會新增，不會覆蓋既有客戶。

## 部署

SQLite 檔案必須放在會保留的磁碟上。無狀態的 serverless（例如沒有持久磁碟的 Vercel）不適合，重新部署或換機器會讓資料消失。

用 Docker，並把 `/app/data` 掛成 volume：

```bash
docker build -t chexian-renewal .
docker run --rm -p 43123:43123 \
  -e COOKIE_SECURE=false \
  -v nanen-data:/app/data \
  chexian-renewal
```

第一次啟動請看容器日誌裡的初始密碼。若要自己指定，另外加上 `INITIAL_ADMIN_PASSWORD`，不要把密碼寫進映像檔。

若網站放在 HTTPS 反向代理後面，設 `COOKIE_SECURE=true`，並讓代理轉送 `x-forwarded-proto`。

同一份 `data/nanen.db` 可以給不同瀏覽器與手機使用；每位夥伴登入後看到的是自己的客戶。
