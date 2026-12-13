import { describe, it, expect } from "vitest";
import { writeFileSync, readFileSync } from "node:fs";
import { buildYearlyResultReviewFree, buildYearlyResultReviewPaid, type YearlyResultReviewInput } from "./buildYearlyResultReview";
import { LOVE_SITUATIONS, CAREER_SITUATIONS } from "../yearlyReadingContext";
const base: YearlyResultReviewInput = { profile:{birthDate:"2000-01-15",birthHour:13,birthMinute:0,birthTimeUnknown:false,calendarType:"solar",gender:"female"},targetYear:2027,love:"dating",career:"employed"};
function stripHeadlines(value: unknown): unknown {
 if (Array.isArray(value)) return value.map(stripHeadlines);
 if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([k])=>k!=="headline").map(([k,v])=>[k,stripHeadlines(v)]));
 return value;
}
describe("headline-only change regression",()=>{
 it("compares exact generated body, advice, evidence, month mapping and missing sections",()=>{
  const cases:YearlyResultReviewInput[]=[];
  for(const love of LOVE_SITUATIONS) for(const career of CAREER_SITUATIONS) cases.push({...base,love:love.key,career:career.key});
  for(const targetYear of [2026,2028,2032]) for(const birthTimeUnknown of [false,true]) cases.push({...base,targetYear,profile:{...base.profile,birthTimeUnknown}});
  cases.push({...base,profile:{...base.profile,birthTimeUnknown:true}});
  for(const birthDate of ["1990-04-23","1996-08-17","2002-02-05"]) cases.push({...base,profile:{...base.profile,birthDate}});
  const rows=cases.map(input=>stripHeadlines({free:buildYearlyResultReviewFree(input),paid:buildYearlyResultReviewPaid(input)}));
  const path=process.env.TYPOGRAPHY_BASELINE_FILE!;
  expect(path).toBeTruthy();
  if(process.env.TYPOGRAPHY_CAPTURE==="1") writeFileSync(path,JSON.stringify(rows));
  else expect(rows).toEqual(JSON.parse(readFileSync(path,"utf8")));
  console.log("BODY REGRESSION",JSON.stringify({cases:cases.length,mode:process.env.TYPOGRAPHY_CAPTURE==="1"?"baseline":"compare",headlinesExcluded:true}));
 });
});
