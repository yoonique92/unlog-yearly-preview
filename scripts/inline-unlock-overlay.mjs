// Test-repository-only source overlay. Never patches generated HTML/JS or upstream refs.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
const root=process.argv[2];
assert.ok(root);
const previewPath="components/saju/YearlyFortunePreview.tsx";
const unlockPath="components/saju/YearlyFortuneUnlock.tsx";
const check=(path,sha)=>assert.equal(execFileSync("git",["hash-object",path],{cwd:root,encoding:"utf8"}).trim(),sha);
check(previewPath,"e79e564c4c49d256a972ba4838080bf215bd0dcd");
check(unlockPath,"1a3320ccb7ec89ca1b41d533d1354fbc19e580e7");
let preview=readFileSync(join(root,previewPath),"utf8");
let unlock=readFileSync(join(root,unlockPath),"utf8");
function once(source,from,to){
  assert.equal(source.split(from).length,2,"expected one source match: "+from.slice(0,90));
  return source.replace(from,()=>to);
}
const constant=preview.match(/const LOCKED_SECTIONS = \[[\s\S]*?\] as const;/)?.[0];
assert.ok(constant);
const start=preview.indexOf('      <section className="mt-5 rounded-[22px] border border-[#E8E2F3]');
const end=preview.indexOf("      </section>",start)+"      </section>".length;
assert.ok(start>0&&end>start);
const locked=preview.slice(start,end);
assert.ok(locked.includes("운석 1개로 전체 운세 보기"));
preview=once(preview,locked,'      <YearlyFortuneUnlock key={year} year={year} previewInline />');
preview=once(preview,'import { LockKeyhole } from "lucide-react";','import YearlyFortuneUnlock from "./YearlyFortuneUnlock";');
preview=once(preview,constant+"\n\n","");
unlock=once(unlock,'import { Gem } from "lucide-react";','import { Gem, LockKeyhole } from "lucide-react";');
unlock=once(unlock,'type StatusPhase =',constant+"\n\n"+'type StatusPhase =');
unlock=once(unlock,'  onInitialStatusSettled,\n}: {','  onInitialStatusSettled,\n  previewInline = false,\n}: {');
unlock=once(unlock,'  onInitialStatusSettled?: () => void;\n','  onInitialStatusSettled?: () => void;\n  previewInline?: boolean;\n');
let inline=once(locked,'        <button\n          type="button"\n          disabled\n          className="mt-5 h-12 w-full cursor-not-allowed rounded-[18px] bg-[#EEE9FF] text-[14px] font-bold text-[#6656C9] opacity-70"\n        >\n          운석 1개로 전체 운세 보기\n        </button>',`        {isInsufficient && (
          <p role="status" className="mt-4 text-[12px] font-bold text-[#B45793]">가상 운석이 부족해요. 새로고침하면 테스트 상태가 초기화돼요.</p>
        )}
        {unlockPhase === "error" && (
          <p role="alert" className="mt-4 text-[12px] font-bold text-[#B45793]">{errorMessage}</p>
        )}
        <button
          type="button"
          onClick={() => void unlock()}
          disabled={isInsufficient || unlockPhase === "unlocking"}
          className="mt-5 h-12 w-full rounded-[18px] bg-[#6656C9] text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:bg-[#AFA6D9]"
        >
          {unlockPhase === "unlocking" ? "신년운세 여는 중..." : "운석 1개로 전체 운세 보기"}
        </button>`);
unlock=once(unlock,'  const isInsufficient = walletBalance < 1 || unlockPhase === "insufficient";\n','  const isInsufficient = walletBalance < 1 || unlockPhase === "insufficient";\n\n  if (previewInline) {\n    return (\n'+inline+'\n    );\n  }\n');
writeFileSync(join(root,previewPath),preview);
writeFileSync(join(root,unlockPath),unlock);
assert.equal(execFileSync("git",["diff","--name-only"],{cwd:root,encoding:"utf8"}).trim(),[previewPath,unlockPath].sort().join("\n"));
console.log("TEST ONLY: inline existing unlock wired into original preview; source files only");
