# Cloudflare Staging 準備（P7）

2026-12-16。**沒有部署任何東西**，以下都在本機驗證。

## 結論

- 遊戲可以完全用靜態檔案提供，不需要伺服器程式。
- 用 Cloudflare 的本機模擬器（Wrangler 4.173.1）跑了完整的 118 項 E2E（Chromium 與 WebKit），117 項一次通過。剩下 1 項（WebKit 捲完整個卡牌圖鑑）在電腦滿載時逾時，單獨重跑 3 次都通過。
- `/free-pick` 已修正為真正的 404。
- 以 Alpha 的規模，預估費用是 **0 元**。

## 怎麼建置

```bash
pnpm build:static
```

產生 `out/`。一般的 `pnpm build` 不受影響。

| 設定 | 說明 |
|---|---|
| `output: "export"` | 只在 `STATIC_EXPORT=1`（由上面的指令設定）時打開 |
| `cacheComponents`、`partialPrefetching` | Next.js 不能同時匯出靜態檔案，所以靜態建置時關掉。這個遊戲沒有伺服器資料，頁面內容相同 |
| 測試開關 | 建置時明確清空「免費卡包」「自由任選」「素材網址」，開發者自己 `.env.local` 的設定不會混進 staging |
| `out/_headers` | 程式檔永久快取；staging 加上 `noindex`，不讓搜尋引擎收錄 |
| `wrangler.jsonc` | 只指向 `out/`，沒有我們的伺服器程式 |

在本機用模擬器跑完整 E2E：

```bash
E2E_STATIC=1 pnpm e2e
```

## `/free-pick` 為什麼回傳 200

1. 功能關閉時，頁面在**建置時**就呼叫 `notFound()`。
2. Next.js 把「找不到」的畫面寫成 `free-pick.html`，把 404 狀態另外記在 `free-pick.meta`。
3. `next start` 會讀那個狀態，所以回 404。靜態匯出只留下 HTML，主機看到檔案存在，就回 200。

玩家看到的一直是「找不到」畫面，**功能沒有被打開**，錯的只有狀態碼。

修正：靜態建置後刪除所有已停用頁面的檔案（包括 Next.js 換頁用的 `.txt` 資料），若有殘留就讓建置失敗。主機沒有檔案，自然回 404。測試會檢查 `/free-pick`、`/free-pick/`、`/free-pick.txt`、`/free-pick.html` 四個網址。日後新增可開關的頁面，要加進 `scripts/build-static.mjs` 的 `SWITCHED`。

**這不是安全機制。** 自由任選的程式仍在玩家下載的 JavaScript 裡，存檔也在玩家的瀏覽器裡，懂技術的人可以自行修改。要當成付費權益，必須由伺服器驗證身分。

## 路由

| 網址 | 結果 |
|---|---|
| `/`、`/campaign`、`/collection`、`/gacha`、`/battle-v3`、`/card-demo`、`/save` | 各自的 HTML |
| `/campaign/<關卡>` | 9 關都已預先產生 |
| `/free-pick`、其他任何網址 | 404 與遊戲的「找不到」頁 |

關卡是否解鎖由瀏覽器中的存檔判斷，與現在相同。

## 資產大小

| 項目 | 數值 | Cloudflare 上限 |
|---|---|---|
| 檔案數 | 991 | 免費 20,000、付費 100,000 |
| 總大小 | 124 MB | 沒有公布總量上限 |
| 最大單檔 | 4.0 MB | 25 MiB |

其中卡牌原圖 59 MB、輕量圖 28 MB、音樂 25 MB、程式與字型 3 MB。玩家只下載看得到的部分，例如卡牌圖鑑開頁約 1 MB。

## 費用

| 項目 | 價格 | Alpha 估計 |
|---|---|---|
| 靜態檔案的請求與流量 | [免費、不限次數](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) | 0 |
| R2（若原圖與音樂改放 R2） | [每月 10 GB 儲存與 1,000 萬次讀取免費，流量免費](https://developers.cloudflare.com/r2/pricing/)；超過後每 GB 0.015 美元、每百萬次讀取 0.36 美元 | 0（素材不到 0.2 GB） |
| 自訂網域 | 依註冊商 | staging 可先用 `workers.dev` 免費子網域 |

## 建議的部署步驟（需要你操作或同意）

1. 你在 Cloudflare 建立 API token，只給 Workers 編輯權限，放進 GitHub 的 `staging` environment secret。我不經手 token。
2. 部署到 `bible-quest-staging`，先用 `workers.dev` 網址。
3. 用 Cloudflare Access 限制只有測試者能進入。只靠 `noindex` 擋不住拿到網址的人。
4. 部署後用同一套 E2E 對 staging 網址跑一次，再做 [iPhone 實機檢查](browsers.md)。
5. 出問題時，可在 Cloudflare 後台回復到前一版。

建議 staging **先把素材一起打包，不依賴 R2**：一次部署就是完整版本，回復時圖片和程式不會對不上。

## 部署前要先決定

- 配樂的 Suno 方案與授權仍待確認。staging 一旦公開，就等於公開播放這些音樂。
- 是否使用 Cloudflare Access，以及測試者名單。
- staging 與現有的 Vercel 站台如何分工。
