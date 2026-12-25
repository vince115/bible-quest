"use client";

// The save as a file: download it, or put one in place of the save in this browser (game/v3/backup.ts does the work).
// Choosing a file changes nothing: first both saves are shown side by side, and only then can one replace the other.
import { useRef, useState } from "react";
import { button } from "@/components/ui/buttons";
import { useLocaleStore, useT } from "@/game/locale";
import { BACKUP_MAX_BYTES, BackupError, currentSave, makeBackup, readBackup, replaceSave, rereadStores, saveStamp, summary, type Backup, type BackupData } from "@/game/v3/backup";
import { CAMPAIGN } from "@/game/v3/campaign";
import { COPY_LIMIT } from "@/game/v3/gacha";
import { MILESTONES } from "@/game/v3/milestones";

type Message = { kind: "good" | "bad"; lines: string[] };

/** The chosen file, beside the save it would replace as it was when it was shown. */
interface Choice {
  backup: Backup;
  now: BackupData;
  stamp: string;
}

export function SaveScreen() {
  const t = useT();
  const locale = useLocaleStore((s) => s.locale);
  const input = useRef<HTMLInputElement>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const download = () => {
    const { data, leftOut } = currentSave();
    const now = new Date();
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    const file = `bible-quest-save-${day}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup(data, now), null, 1)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = file;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setMessage({ kind: "good", lines: [t("v3.save.exported", { file }), ...(leftOut.length ? [t("v3.save.leftOut", { n: leftOut.length, limit: COPY_LIMIT })] : [])] });
  };

  const choose = async (file: File | undefined) => {
    setMessage(null);
    setChoice(null);
    if (!file) return;
    try {
      if (file.size > BACKUP_MAX_BYTES) throw new BackupError("tooBig");
      const backup = readBackup(await file.text());
      setChoice({ backup, now: currentSave().data, stamp: saveStamp() });
    } catch (e) {
      const { problem, where } = e instanceof BackupError ? e : new BackupError("notJson");
      setMessage({ kind: "bad", lines: [t(`v3.save.error.${problem}`, { where: where.slice(0, 60) }), t("v3.save.error.same")] });
    }
  };

  const replace = async () => {
    if (!choice) return;
    if (saveStamp() !== choice.stamp) {
      setChoice({ ...choice, now: currentSave().data, stamp: saveStamp() });
      setMessage({ kind: "bad", lines: [t("v3.save.moved")] });
      return;
    }
    try {
      replaceSave(choice.backup.data);
    } catch {
      setMessage({ kind: "bad", lines: [t("v3.save.error.write")] });
      return;
    }
    setChoice(null);
    await rereadStores();
    setMessage({ kind: "good", lines: ["v3.save.done"] });
  };

  const rows = choice && ([summary(choice.now), summary(choice.backup.data)] as const);
  const of: Partial<Record<string, number>> = { stages: CAMPAIGN.length, milestones: MILESTONES.length };

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 p-6 text-sm leading-relaxed text-stone-300">
      <h1 className="text-center text-3xl font-bold text-stone-100">{t("nav.save")}</h1>
      <p className="text-base text-[#efe2bd]">{t("v3.save.notice")}</p>
      <p>{t("v3.save.what")}</p>

      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={download} className={button("primary")}>
          {t("v3.save.export")}
        </button>
        <button onClick={() => input.current?.click()} className={button("secondary")}>
          {t("v3.save.import")}
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          aria-label={t("v3.save.import")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            void choose(file).finally(() => {
              if (input.current) input.current.value = ""; // the same file can be chosen again
            });
          }}
        />
      </div>

      {message && (
        <div role={message.kind === "bad" ? "alert" : "status"} className={`rounded-xl px-4 py-3 ${message.kind === "bad" ? "bg-red-950/80 text-red-100" : "bg-stone-950/85 text-[#efe2bd]"}`}>
          {message.lines.map((line) => (
            <p key={line}>{line === "v3.save.done" ? t(line) : line}</p>
          ))}
        </div>
      )}

      {choice && rows && (
        <section aria-label={t("v3.save.file")} className="flex flex-col gap-4 rounded-xl bg-stone-950/85 p-4">
          <table className="w-full tabular-nums">
            <thead>
              <tr className="text-stone-400">
                <td />
                <th scope="col" className="pb-2 pl-3 text-right font-normal">{t("v3.save.now")}</th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">{t("v3.save.file")}</th>
              </tr>
            </thead>
            <tbody>
              {(["stages", "kinds", "cards", "points", "milestones"] as const).map((k) => (
                <tr key={k}>
                  <th scope="row" className="py-1 text-left font-normal">{t(`v3.save.${k}`)}</th>
                  {rows.map((r, i) => (
                    <td key={i} className={`py-1 pl-3 text-right font-bold ${i ? "text-[#f2d27a]" : "text-stone-200"}`}>
                      {r[k]}
                      {of[k] && ` / ${of[k]}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-stone-400">{t("v3.save.madeAt", { time: new Date(choice.backup.exportedAt).toLocaleString(locale === "zh" ? "zh-TW" : "en") })}</p>
          <p className="font-bold text-stone-100">{t("v3.save.warning")}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={() => {
                setChoice(null);
                setMessage(null);
              }}
              className={button("secondary")}
            >
              {t("v3.save.cancel")}
            </button>
            <button onClick={() => void replace()} className={button("important")}>
              {t("v3.save.confirm")}
            </button>
          </div>
        </section>
      )}

      <p className="text-xs text-stone-400">{t("v3.save.honest")}</p>
    </main>
  );
}
