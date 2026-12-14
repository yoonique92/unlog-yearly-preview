// Source-only integration in a disposable pinned checkout.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const root=process.argv[2];
function edit(path,fn){
 const full=join(root,path);
 writeFileSync(full,fn(readFileSync(full,"utf8")));
}
function once(source,from,to){
 assert.equal(source.split(from).length,2,"expected one match: "+from.slice(0,100));
 return source.replace(from,()=>to);
}
edit("components/saju/YearlyFortunePreview.tsx",s=>{
 s=once(s,'import YearlyFortuneUnlock from "./YearlyFortuneUnlock";','import YearlyFortuneUnlock from "./YearlyFortuneUnlock";\nimport { YearlyReviewFreeCard } from "./YearlyResultReview";\nimport type { YearlyResultReviewFree } from "../../lib/yearly/buildYearlyResultReview";');
 s=once(s,'preview: { year: number; text: string };','preview: YearlyResultReviewFree;');
 s=once(s,'const [previewText, setPreviewText] = useState("");','const [review, setReview] = useState<YearlyResultReviewFree | null>(null);');
 s=once(s,'setPreviewText(data.preview.text);','setReview(data.preview);');
 const start=s.indexOf('      <section className="mt-6 rounded-[22px] border border-white/80 bg-white/75');
 const end=s.indexOf("      </section>",start)+"      </section>".length;
 assert.ok(start>0&&end>start&&s.slice(start,end).includes("{previewText}"));
 s=once(s,s.slice(start,end),'      {review && <YearlyReviewFreeCard data={review} />}');
 return once(s,'<YearlyFortuneUnlock key={year} year={year} previewInline />','<YearlyFortuneUnlock key={year} year={year} previewInline reviewInput={{ profile: { ...user, birthTimeUnknown: Boolean(user.birthTimeUnknown) }, targetYear: year, love, career }} />');
});
edit("components/saju/YearlyFortuneUnlock.tsx",s=>{
 s=once(s,'import YearlyCard from "../YearlyCard";','import YearlyCard from "../YearlyCard";\nimport { YearlyReviewPaidCards } from "./YearlyResultReview";\nimport { buildYearlyResultReviewPaid, type YearlyResultReviewInput } from "../../lib/yearly/buildYearlyResultReview";');
 s=once(s,'  previewInline = false,\n','  previewInline = false,\n  reviewInput,\n');
 s=once(s,'  previewInline?: boolean;\n','  previewInline?: boolean;\n  reviewInput?: YearlyResultReviewInput;\n');
 s=once(s,'  if (unlocked && interpretation) {\n    return (','  if (unlocked && interpretation) {\n    if (previewInline && reviewInput) {\n      try {\n        return <div data-unlock-id={unlockId ?? undefined}><YearlyReviewPaidCards data={buildYearlyResultReviewPaid(reviewInput)} /></div>;\n      } catch {\n        return <p role="alert" className="mt-6 rounded-[22px] bg-white p-5 text-[13px]">검수용 상세 해석을 생성하지 못했어요. 다른 연도를 선택해 주세요.</p>;\n      }\n    }\n    return (');
 return once(s,'"전체 흐름",\n  "연애운",\n  "금전운",\n  "건강운",\n  "커리어운",\n  "학업운",','"애정운",\n  "금전운",\n  "직업운",\n  "건강운",\n  "대인운",\n  "학업운",\n  "월별 운세",');
});
edit("scripts/yearly-preview/request.ts.txt",s=>{
 s=once(s,'import { getSaju } from "./saju";','import { getSaju } from "./saju";\nimport { buildYearlyResultReviewFree } from "./yearly/buildYearlyResultReview";');
 s=once(s,'const profile = {','const defaultProfile = {');
 s=once(s,'const demoUser = { id: "yearly-preview-fixture", name: "테스트 프로필", provider: "google", sajuProfile: profile };','function getProfile() {\n  const unknown = typeof window !== "undefined" && sessionStorage.getItem("unlog-yearly-review-unknown") === "1";\n  return { ...defaultProfile, birthTimeUnknown: unknown, birthHour: unknown ? 12 : defaultProfile.birthHour };\n}');
 s=once(s,'function reading(year: number) {\n  const saju','function reading(year: number) {\n  const profile = getProfile();\n  const saju');
 s=once(s,'if (method === "GET" && url.pathname === "/api/auth/me") return reply({ success: true, user: demoUser });','if (method === "GET" && url.pathname === "/api/auth/me") return reply({ success: true, user: { id: "yearly-preview-fixture", name: "테스트 프로필", provider: "google", sajuProfile: getProfile() } });');
 const start=s.indexOf("    const interpretation = reading(context.year);");
 const end=s.indexOf("\n  }",start);
 assert.ok(start>0&&end>start&&s.slice(start,end).includes("preview:"));
 return once(s,s.slice(start,end),'    try {\n      const preview = buildYearlyResultReviewFree({ profile: getProfile(), targetYear: context.year, love: context.love, career: context.career });\n      return reply({ success: true, profileReady: true, preview });\n    } catch { return reply({ success: true, profileReady: false }); }');
});
edit("scripts/yearly-preview/page.tsx.txt",s=>{
 s=once(s,'import { Suspense } from "react";','import { Suspense, useEffect, useState } from "react";');
 s=once(s,'  const params = useSearchParams();','  const params = useSearchParams();\n  const [unknown, setUnknown] = useState(false);\n  useEffect(() => { setUnknown(sessionStorage.getItem("unlog-yearly-review-unknown") === "1"); }, []);');
 return once(s,'      <div className="mt-1 flex flex-wrap gap-3">','      <p className="mt-1 font-semibold">개선형 해석 검수 · 기존 엔진 재사용 · 6개 분야 + 12개월 · 전체 종합 개인화 추가 검증 대상</p>\n      <button type="button" className="mt-1 underline" onClick={() => { sessionStorage.setItem("unlog-yearly-review-unknown", unknown ? "0" : "1"); window.location.reload(); }}>{unknown ? "출생 시간 확인으로 변경" : "출생 시간 미상으로 확인"}</button>\n      <div className="mt-1 flex flex-wrap gap-3">');
});
console.log("REVIEW STAGE: genuine V1 copies; no fabricated missing content; mock only");
