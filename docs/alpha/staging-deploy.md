# Staging 部署手冊

2026-12-25。流程在 `.github/workflows/staging.yml`。**目前還沒有部署過，也還沒有設定任何帳號或密鑰。** 只處理 staging，與正式站無關。

## 流程做什麼

只能在 GitHub 的 Actions 頁面手動按下執行。push、PR、合併都不會觸發。

| 工作 | 什麼時候執行 | 做什麼 | 拿得到密鑰嗎 |
|---|---|---|---|
| Build and verify | 每次 | 型別、lint、單元測試、相依套件稽核、`pnpm build:static`、Wrangler 試跑（不上傳）、在 Cloudflare 本機模擬器上玩一遍 | 否 |
| Authorize deployment | 只有選 `deploy` | 下面六項授權檢查 | 否 |
| Deploy to staging | 授權通過，**而且審核者按下批准** | 再查一次 Access → 上傳剛才測過的同一批檔案 → 再查一次 Access | 只有上傳那一步 |

預設是 `verify`：只建置與驗證，不可能部署。

授權檢查有任何一項不符就停止：

1. 從 `main` 執行。
2. 輸入框打了 `bible-quest-staging`。
3. 總開關 `STAGING_DEPLOY_ENABLED` 是 `true`。
4. GitHub 的 `staging` environment 存在、有審核者、管理員不能跳過。（GitHub 遇到不存在的 environment 會自動建一個沒有保護的，所以要先查。）
5. 這個 environment 只允許 `main`。
6. 以**沒有登入**的身分打開 staging 的五個網址，每一個都被導到 Cloudflare Access 登入頁。連不上也算不通過。

密鑰沒設時，上傳那一步會直接失敗，不會部署。

## 一次性設定

請照順序做。前三段都在鎖門，最後才打開總開關。

### 1. Cloudflare：建立空白 Worker

先放一個沒有遊戲內容的 Worker，才有東西可以上鎖。

1. 登入 Cloudflare → **Workers & Pages** → 建立 Worker，選 Hello World 範本。
2. 名稱必須是 `bible-quest-staging`，然後部署。
3. 記下網址 `https://bible-quest-staging.<你的子網域>.workers.dev`。

### 2. Cloudflare：設定 Access

1. 帳號還沒開 Zero Trust 的話，先依畫面完成設定。
2. **Workers & Pages** → `bible-quest-staging` → **Access** 分頁 → **Protect this Worker behind Access**。
3. 範圍選 **All traffic**，不要選 Previews only。
4. 政策先選 **Cloudflare account**（只有你自己），按 **Apply Access**。
5. 要加測試者時：**Zero Trust** → **Access controls** → **Applications** → 打開這個應用程式 → 新增 Allow 政策，條件選 **Emails**，填入測試者的 email。不要用 Everyone，也不要用 Bypass。
6. 用無痕視窗打開網址，應該看到登入頁，而不是 Hello World。

測試者名單只放在 Cloudflare，不要寫進 repo，因為 repo 是公開的。

### 3. GitHub：保護 environment

repo → **Settings** → **Environments** → **New environment**，名稱 `staging`：

1. 勾選 **Required reviewers**，加入 `vince115`。
2. **Prevent self-review 不要勾**。目前只有你一個人，勾了就沒有人能批准。
3. 取消勾選 **Allow administrators to bypass configured protection rules**。
4. **Deployment branches and tags** 選 **Selected branches and tags**，只加一條：類型 branch、名稱 `main`。
5. 按 **Save protection rules**。

### 4. Cloudflare token 與 GitHub 密鑰

1. Cloudflare → **Manage Account** → **Account API tokens** → **Create Token** → 自訂。
2. 權限只給 **Workers Scripts：Edit**，範圍只選這個帳號，並設到期日（建議 90 天）。這個最小權限還沒有實際部署驗證過；如果第一次部署因權限不足被拒，再看錯誤訊息補上缺的那一項。
3. 回到 GitHub 的 `staging` environment → **Environment secrets**，新增：
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

一定要放在 **environment** secrets，不是 repository secrets：放在 repository，其他流程也讀得到，審核者就擋不住。不要把 token 貼到對話、PR、文件或 `.env`。

### 5. GitHub：變數與總開關

repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → **Repository variables**：

| 名稱 | 值 |
|---|---|
| `STAGING_URL` | 第 1 段的網址，結尾不要加 `/` |
| `STAGING_DEPLOY_ENABLED` | `true`。**最後才設**；平常不部署時可以改回 `false` |

## 部署

1. 確認 `main` 的 CI 是綠的。
2. **Actions** → **Staging** → **Run workflow**，分支選 `main`。
3. mode 選 `deploy`，confirm 輸入 `bible-quest-staging`。
4. 前兩個工作通過後會停下來等你。按 **Review deployments** → 勾 `staging` → **Approve and deploy**。
5. 完成後，執行頁面的摘要會列出 commit 與 Cloudflare 版本編號。
6. 用無痕視窗確認仍會看到登入頁，再用測試者帳號登入玩一次。

如果最後一步「Check that the new version is behind Cloudflare Access too」失敗，代表網站可能沒有上鎖：立刻照下面「緊急關閉」處理。

## 回復到前一版

每次部署都是 Cloudflare 上的一個完整版本，包含程式、圖片與音樂。版本標記是 commit 的前 12 碼。

### 平常的做法：Cloudflare 後台（約 1 分鐘，不需要 token）

1. **Workers & Pages** → `bible-quest-staging` → **Deployments**。
2. 找到要回去的版本，用標記對照 commit。
3. 右邊的 **⋯** → **Rollback**，確認。
4. 用無痕視窗確認登入頁還在，登入後確認遊戲是舊版。
5. 請測試者重新整理頁面。回復前就開著的頁面，可能還在要新版的檔案。

### 之後要做的事

回復只改 Cloudflare，不改 git。下一次部署仍然是 `main` 的內容，所以要在 `main` 上 revert 有問題的 commit，否則問題會再次上線。先把 `STAGING_DEPLOY_ENABLED` 改成 `false`，可以避免修好之前又部署出去。

### 會影響什麼

| 項目 | 影響 |
|---|---|
| 玩家存檔 | 不會被刪除或還原，它在玩家的瀏覽器裡。要是新版改過存檔格式，舊版可能讀不懂：這種版本回復前，先請測試者下載備份 |
| Cloudflare Access | 不受影響，它不屬於版本的一部分 |
| 可以回到哪裡 | 最近 100 個版本；超過 30 天的舊版可能被 Cloudflare 清掉 |
| 第一個版本 | 是空白的 Hello World。回到它等於把遊戲下架 |

### 緊急關閉

Worker → **Settings** → **Domains & Routes** → `workers.dev` 按 **Disable**，整個網址就停止服務。`wrangler.jsonc` 會在下次部署時重新打開它，所以同時把 `STAGING_DEPLOY_ENABLED` 改成 `false`。

token 外洩時：在 Cloudflare 刪除該 token，再到 GitHub environment 換新的。

## 已驗證與未驗證

| 項目 | 結果 |
|---|---|
| YAML 語法（actionlint 1.7.12） | 通過 |
| 只有手動觸發、預設 `verify`、密鑰只在上傳那一步、其他流程不能部署 | `scripts/staging.test.ts` 固定檢查，改壞了 CI 會失敗 |
| 以目前的 GitHub 設定要求部署 | 被授權檢查拒絕，列出三個原因 |
| 沒有密鑰時執行上傳步驟 | 停止，沒有呼叫 Wrangler |
| 靜態檔案與 Workers Static Assets 相容 | Wrangler 試跑通過，並在本機模擬器上通過桌面版全部 E2E |
| 真正的部署、token 權限、真實的 Access 登入頁、後台回復 | **未驗證**，要等設定完成後的第一次部署 |

檢查只能證明「沒登入的人會被導到登入頁」，不能證明政策只允許對的人。名單要由你在 Cloudflare 確認。
