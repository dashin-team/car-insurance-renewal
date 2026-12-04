# 車險續保通知

每位夥伴用自己的帳號登入，只能看到自己的車險客戶、到期日和續保狀態。

## 技術

- Next.js、React、TypeScript、Tailwind CSS、shadcn/ui
- Postgres。部署到 Netlify 時使用 [Netlify Database](https://docs.netlify.com/build/data-and-storage/netlify-database/)（`@netlify/database`，連線字串是 `NETLIFY_DB_URL`）。沒有 Netlify Database 時，改用任何 Postgres 的 `DATABASE_URL`（例如 [Neon 免費方案](https://neon.tech)）
- 密碼以 scrypt 雜湊，登入狀態存在 httpOnly cookie，工作階段 14 天。工作階段存在資料庫，重新部署不會把人登出

需要 Node.js 22 以上。

## 本機執行

先準備一個 Postgres，並把連線字串放進環境變數。不要把連線字串或密碼寫進檔案再提交。

```bash
npm install
export DATABASE_URL="postgres://USER:PASSWORD@HOST/DB?sslmode=require"
npm run db:migrate
npm run dev
```

`db:migrate` 可以省略。第一次有請求進來時，程式也會自己建立資料表並視需要建立管理員。

瀏覽器開啟 [http://localhost:43123](http://localhost:43123)。

```bash
npm test
npm run lint
npm run build
npm start
```

`npm test` 使用記憶體內的 Postgres，不需要 `DATABASE_URL`。

第一次啟動、而且資料庫裡還沒有任何使用者時，會建立一位管理員。

## 初始管理員

帳號預設是 `admin`，可用環境變數 `ADMIN_USERNAME` 改掉。這個值可以是中文，例如 `南恩`。管理員在人員管理新增的帳號只能使用英數、點、底線或減號。中文帳號只給這位由環境變數建立的管理員。

密碼只在建立第一個使用者時決定，來源是環境變數 `INITIAL_ADMIN_PASSWORD`。沒有設定時，伺服器會產生一組隨機密碼，並只在日誌印出一次。請用那組密碼登入，立刻到「設定」變更。重新啟動不會再印出或重設密碼。程式裡沒有寫死的密碼。

清空資料庫裡的使用者之後，下次啟動會再建立管理員。

## 人員管理

- 沒有公開的註冊頁、註冊連結或註冊 API。夥伴不能自己建立帳號，用不存在的帳號登入也不會自動建帳。只有管理員能在「人員管理」（`/admin/users`）新增人員、設定新密碼、把夥伴重設為共用初始密碼、調整角色、開放或停用登入，以及刪除帳號。夥伴不能管理其他人。設定頁只改顯示名稱與密碼。
- 不能刪除最後一位管理員，也不能停用自己或最後一位管理員的登入。停用後，該帳號無法登入，既有登入也會失效。
- 刪除某人時只會處理那個人的資料。沒有客戶時，會刪除帳號、登入工作階段與理賠紀錄。已有客戶時，必須勾選確認，才會一併刪除那些客戶、理賠紀錄與提醒紀錄。其他夥伴的客戶不會被刪除。
- 管理員看得到客戶人數與最近成功登入時間（台北時間）。還沒登入過顯示「尚未登入」。「登入紀錄」可看最近的時間與帳號。看不到其他夥伴的客戶內容。
- 夥伴登入後仍可新增、修改與刪除自己的客戶，看不到別人的客戶內容。
- 人員名單顯示職級（DM、SP、UM、CA）與區。管理員可以改這兩項；存檔之後，下次啟動不會再用組織表覆蓋。
- DM、SP、UM 且有區的人是主管，在「轄下」只看自己那一區其他夥伴有沒有打進客戶、筆數和最近登入。看不到客戶姓名或車牌，也不能改那些客戶。CA，以及區裡沒有其他人的主管，看不到別區的資料。

若設定 `PARTNER_INITIAL_PASSWORD`，伺服器啟動時會為名單中尚未存在的夥伴建立帳號（角色為夥伴，可以登入）。若啟動當下還沒寫入，第一次開啟頁面時會再補一次。這件事不在登入動作裡進行，所以不會因為有人嘗試登入才建立帳號。已存在的帳號不會被改密碼、改名稱或改角色，管理員也不會被改動。沒有設定這個變數時不會建立這些帳號。日誌只會在有新建帳號時寫一行人數，不會寫出密碼。這個初始密碼可以短於 8 個字元。管理員新增人員或設定密碼時，短於 8 個字元的密碼必須是這個初始密碼；英文字母大小寫可以不同，數字必須相同。人員管理也可以一鍵把夥伴重設回這個初始密碼。

每人在「設定」自行變更密碼時，夥伴仍需 8–72 個字元。管理員可以設定 1–72 個字元，避免較短的管理員密碼無法在這裡更換。夥伴登入時，共用初始密碼以及管理員為夥伴設定的密碼都不區分英文字母大小寫，數字與其他字元必須相同。已存在的初始密碼雜湊仍可用原來的拼法，或只改字母大小寫來登入；夥伴登入成功後會改存成標明不分字母大小寫的雜湊，不會保存明文。夥伴自己換掉的密碼，以及管理員自己的密碼，則區分大小寫。

## 環境變數

| 變數 | 說明 |
| --- | --- |
| `NETLIFY_DB_URL` | Netlify Database 的連線字串。在 Netlify 上部署後會自動注入，不要寫進 Git |
| `NETLIFY_DATABASE_URL` | 舊版 Netlify DB 擴充功能的變數名稱。只有在沒有 `NETLIFY_DB_URL` 時才會讀它 |
| `DATABASE_URL` | 一般 Postgres 連線字串。前兩個都沒設定時使用，例如 Neon 免費方案 |
| `ADMIN_USERNAME` | 第一個管理員帳號，預設 `admin`。可以是 `南恩` 這類非英數名稱 |
| `INITIAL_ADMIN_PASSWORD` | 第一個管理員的密碼。未設定時自動產生，並只寫進伺服器日誌一次 |
| `PARTNER_INITIAL_PASSWORD` | 選用。有設定時，啟動時為尚未存在的夥伴建立初始密碼。不要寫進 Git。未設定則不建立這些帳號，也不會重設既有密碼 |
| `COOKIE_SECURE` | `true` 時 cookie 只走 HTTPS。請求帶有 `x-forwarded-proto: https` 時也會自動開啟。Netlify 的 HTTPS 站台會帶這個標頭 |

若三個連線字串同時存在，採用順序是 `NETLIFY_DB_URL`、`NETLIFY_DATABASE_URL`、`DATABASE_URL`。

## 客戶資料

可以新增、修改、刪除、搜尋。欄位是客戶姓名、車牌號碼、車種、強制險到期日、任意險到期日、備註。兩個到期日至少填一個。

Excel 可在瀏覽器匯出，也可下載含範例與「填寫說明」的範本再匯入。範例列會略過。同一車牌會更新原來那一筆，並保留原備註。日期可寫民國（`116/03/01`）或西元（`2027/03/01`）。身分證字號不會儲存。

PDF、Excel、CSV 與圖片都在瀏覽器裡讀取，檔案不會上傳。PDF 若沒有文字，會改辨識畫面。

## 車禍理賠追蹤

導覽的「理賠進度追蹤」改名為「車禍理賠追蹤」（網址仍是 `/claims`，舊網址 `/reminders` 會轉過來）。每位夥伴可以新增、修改、刪除自己的理賠紀錄。欄位是事故者、車禍日期、理賠人員、理賠人員電話、進度與備註，也可以選擇關聯自己的一位客戶，不關聯也可以。看不到其他夥伴的紀錄。主管在「轄下」仍然只看人數與登入，看不到事故者、理賠人員或客戶內容。

車禍日期以台北時間的日期計算，不記幾點。已經存過時間的舊紀錄，會沿用當天的日期。滿一個日曆月之後（當月沒有該日就算到月底），總覽會出現「車禍已滿一個月，可申請初判表」，並帶出事故者與日期。按「已申請」之後，這則通知會消失。總覽也會列出還沒結案的車禍理賠，並可前往完整清單。

到期資訊沒有拿掉。60 天內即將到期，以及已過期還沒續保的客戶，改列在總覽的「到期提醒」，仍可標為已讀。總覽的「車險續保通知」維持兩個月內、尚未過期的續保清單。

若帳號 `kiwi8727`（梁仕翰）已經存在，啟動或 `db:migrate` 會為這個人寫入一批假資料，姓名與備註都標成「範例資料，可刪除」。沒有這個帳號就略過。已經有範例列時不會再寫，其他夥伴的資料不會被改。這些列可以照平常方式修改或刪除。範例預約報價另外檢查，所以舊的範例客戶已經存在時，仍會補上報價單。

## 車險預約報價單

導覽在「車禍理賠追蹤」後面有「車險預約報價單」（`/quotes`）。每位夥伴新增、修改、刪除自己的預約，欄位有客戶姓名、聯絡電話、車牌、車種、出廠年月、強制險與任意險到期日、想報價的項目、預約聯絡日期、狀態與備註，也可以關聯自己的一位客戶。待報價而且聯絡日是今天或更早（台北時間）時，導覽會顯示筆數。看不到其他夥伴的內容。

## 部署到 Netlify（免費方案）

這個網站用 Git 部署，分支是 `main`。Netlify 的函式沒有持久磁碟，所以資料放在 Postgres，不放在 SQLite 檔案。

Netlify 會自動套用 OpenNext，支援這個專案的 Next.js 版本。不要另外安裝或在 `netlify.toml` 釘選 `@netlify/plugin-nextjs`，否則會停用自動更新。

`package.json` 已依賴 `@netlify/database`。Netlify 看到這個套件就會建立 Netlify Database，並注入 `NETLIFY_DB_URL`。`netlify/database/migrations/` 裡的 SQL 會在每次部署發布前自動執行。應用程式第一次收到請求時也會再確認一次結構（`CREATE TABLE IF NOT EXISTS`），所以就算改用 Neon 的 `DATABASE_URL`，也不用手動下 SQL。

Netlify Database 屬於 credit 方案。儲存空間目前不另外收費，運算與流量會用方案內的 credits。免費額度通常夠這個內部工具使用。若帳號無法建立資料庫（部署日誌出現 database feature not available），改走下面的 Neon 步驟。

### 用 Netlify Database

1. 開啟 [Netlify](https://app.netlify.com)，選擇 **Add new project** → **Import an existing project**。
2. 授權 GitHub，選 `dashin-team/car-insurance-renewal`。
3. 分支選 `main`。建置指令維持 `npm run build`（`netlify.toml` 已寫好）。Publish directory 留空，交給 Netlify 的 Next.js adapter。Node 版本由 `netlify.toml` 設為 22。
4. 展開 **Environment variables**，至少新增：
   - `INITIAL_ADMIN_PASSWORD`：第一個管理員的密碼。不要把這個值提交到 Git。
   - `ADMIN_USERNAME`：選填。預設 `admin`。若要中文帳號，填 `南恩`。
   - `PARTNER_INITIAL_PASSWORD`：選填。有設定時，伺服器啟動會建立尚未存在的夥伴帳號。不要把這個值提交到 Git。
5. 按 **Deploy**。第一次部署會建立資料庫並套用 migration。不要自己填 `NETLIFY_DB_URL`，平台會注入。
6. 部署完成後打開網址，用上面的帳號密碼登入，立刻到「設定」改掉密碼。
7. 若沒有設定 `INITIAL_ADMIN_PASSWORD`，到 **Logs** → **Functions** 找只出現一次的「已建立初始管理員」日誌。那個隨機密碼不會再印第二次。

之後只要推上 `main`，Netlify 就會重新部署。資料留在 Netlify Database，不會因為重新部署而消失。

### 改用 Neon 免費方案

帳號無法使用 Netlify Database 時：

1. 到 [Neon](https://neon.tech) 建立免費專案。
2. 複製 **pooled** connection string（主機名稱通常含 `-pooler`，並帶 `sslmode=require`）。
3. 在 Netlify 的 **Project configuration** → **Environment variables** 新增 `DATABASE_URL`，值貼上那條連線字串。範圍選 **All** 或至少包含 **Production** 與 **Functions** 能讀到的 runtime。不要同時留下另一組會覆寫它的 `NETLIFY_DB_URL`。
4. 重新部署。第一次有人打開網站時，程式會建立資料表與初始管理員。也可以在本機對同一個 `DATABASE_URL` 執行 `npm run db:migrate`。
5. 用 `ADMIN_USERNAME` 與 `INITIAL_ADMIN_PASSWORD` 登入。

同一份資料庫可以給不同瀏覽器與手機使用；每位夥伴登入後看到的是自己的客戶。
