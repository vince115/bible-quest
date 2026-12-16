# Bible Quest — 經文卡牌冒險

以聖經故事為題材的卡牌對戰玩法原型。

> 目前仍是測試中的原型，內容與規則隨時會調整。

## 目前可以玩的內容

| 功能 | 狀態 |
|---|---|
| 主線闖關 | 9 關、13 場戰鬥（含曠野試探的地獄級加戰）。前面的關卡都通過才解鎖下一關；每關借用該時期的角色，沒有卡也能玩 |
| 桌遊規則戰鬥 | 抽經文卡、把紅綠藍能量貼給角色、出招；最多 6 人，可手動或自動戰鬥 |
| 通關獎勵 | 每次通關隨機掉一張該關的卡，並得到祝福點（首次 300、之後 100） |
| 抽卡 | 9 個時期的卡包，每包 300 祝福點、5 張卡，有 3D 開包動畫；點數只能在遊戲中取得 |
| 我的收藏 | 220 種可收集的卡，同一張最多 6 份，多的換成祝福點；可以丟棄 |
| 自有卡牌闖關 | 只用自己收藏的卡出戰 |
| 卡牌圖鑑 | 全部角色、敵人與經文卡 |
| 中英文介面、配樂與音效 | 聲音預設關閉，由右上角開啟 |

還沒有的：會員、後端、金流、多人連線。進度只存在這個瀏覽器裡，清除網站資料就會消失，也不會同步到其他裝置。
GR 卡目前還拿不到，魔法版（MP／SP）暫停開發。

Alpha 的盤點、平衡與掉落提案見 [`docs/alpha/`](docs/alpha/README.md)。

## 執行

需要 Node.js 20.9 以上和 [pnpm](https://pnpm.io)。

```bash
pnpm install
pnpm dev
```

開啟 <http://localhost:3000>。

### 檢查與測試

```bash
pnpm typecheck   # 型別
pnpm lint        # ESLint，任何警告都算失敗
pnpm test        # 單元測試
pnpm e2e         # Playwright 端對端測試（第一次先執行 pnpm exec playwright install chromium）
pnpm images      # 重做輕量版圖片（dev 與 build 會自動執行；--force 全部重做）
pnpm sim         # 平衡與抽卡模擬，只印出報表，不屬於測試
```

每個 PR 都會在 GitHub Actions 跑前四項，加上正式版建置與相依套件安全檢查（`.github/workflows/ci.yml`）。

## 技術

Next.js · React · TypeScript · Tailwind CSS · Zustand · three.js · Vitest · Playwright

## 第三方內容

`.claude/skills/` 中部分 skill 來自其他專案，來源與授權見 [`THIRD_PARTY.md`](.claude/skills/THIRD_PARTY.md)。
