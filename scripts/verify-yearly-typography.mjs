import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
import {mkdirSync,writeFileSync,readFileSync} from "node:fs";
const require=createRequire(join(process.env.RUNNER_TEMP,"browser","package.json"));
const {chromium}=require("playwright");
const base=process.env.PREVIEW_BASE;
const mode=process.env.TYPO_MODE;
const output=process.env.EVIDENCE_DIR||"evidence";
const baselinePath=process.env.TYPO_BASELINE;
assert.ok(base&&mode&&baselinePath);
mkdirSync(output,{recursive:true});
const browser=await chromium.launch(), reports=[];
const expected=mode==="baseline"?{birth:11,pillars:10,gods:10,korean:9,rows:10,previewLabel:13,body:15,fieldLabel:15,monthLabel:13,tip:14}:{birth:15,pillars:14,gods:14,korean:13,rows:13,previewLabel:16,body:18,fieldLabel:18,monthLabel:16,tip:17};
try{
 for(const width of [320,390,430,1440]){
  const ctx=await browser.newContext({viewport:{width,height:width===1440?900:844},isMobile:width!==1440,hasTouch:width!==1440,locale:"ko-KR",timezoneId:"Asia/Seoul"});
  const errors=[],api=[],external=[];
  await ctx.route("**/*",r=>{const url=r.request().url();if(/\/api\/(auth|stones|saju)(\/|$)/.test(url)){api.push(url);return r.abort();}if(url.startsWith(base+"/")||/^(data:|blob:)/.test(url))return r.continue();external.push(url);return r.abort();});
  const page=await ctx.newPage();page.setDefaultTimeout(25000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&/\/(image|font|_next)\//.test(r.url()))errors.push(r.status()+" "+r.url());});
  await page.clock.setFixedTime(new Date("2026-12-13T03:00:00Z"));
  assert.ok((await page.goto(base+"/saju/yearly/?year=2027&love=dating&career=employed",{waitUntil:"networkidle"}))?.ok());
  const free=page.getByTestId("yearly-review-free");await free.waitFor();
  assert.equal(await page.getByTestId("yearly-review-paid").count(),0);
  const manse=page.getByText("✦ 나의 만세력",{exact:true}).locator("..");
  const manseData=await manse.evaluate(el=>{
   const ps=[...el.querySelectorAll("p")];
   const style=p=>{const c=getComputedStyle(p);return {font:parseFloat(c.fontSize),weight:c.fontWeight,color:c.color,family:c.fontFamily,overflow:p.scrollWidth>p.clientWidth+1,text:p.textContent}};
   const hasClass=(p,s)=>p.className.includes(s);
   const byClass=s=>ps.filter(p=>hasClass(p,s)).map(style);
   const row=Array.from(el.querySelectorAll('[data-testid^="manse-info-"] p')).map(style);
   const summary=ps.find(p=>p.textContent.includes("(양력)")||p.textContent.includes("(음력)"));
   return {birth:style(summary),pillars:ps.filter(p=>["시주","일주","월주","년주"].includes(p.textContent)).map(style),gods:byClass("text-[#514A70]"),korean:byClass("text-[#797286]"),hanja:ps.filter(p=>hasClass(p,"leading-none")&&hasClass(p,"text-[#30286D]")).map(style),rows:row,card:{width:el.offsetWidth,padding:getComputedStyle(el).paddingInlineStart,radius:getComputedStyle(el).borderRadius}};
  });
  assert.equal(manseData.birth.font,expected.birth);
  for(const k of ["pillars","gods","korean","rows"]) {assert.ok(manseData[k].length);assert.ok(manseData[k].every(x=>x.font===expected[k]));}
  assert.equal(manseData.hanja.length,8);assert.ok(manseData.hanja.every(x=>x.font===24));
  if(mode!=="baseline") for(const k of ["pillars","gods","korean","rows"]) assert.ok(manseData[k].every(x=>!x.overflow),k+" overflows at "+width);
  if(mode!=="baseline")assert.equal(manseData.birth.overflow,false);
  await manse.scrollIntoViewIfNeeded();await page.screenshot({path:output+"/"+width+"-manse.png"});
  const readFree=await free.evaluate(el=>{const style=p=>{const c=getComputedStyle(p);return {font:parseFloat(c.fontSize),weight:c.fontWeight,color:c.color,family:c.fontFamily,overflow:p.scrollWidth>p.clientWidth+1,text:p.textContent};};return {label:style(el.querySelector("p")),title:style(el.querySelector("h2")),body:[...el.querySelectorAll("div.space-y-3 p")].map(style),card:{width:el.offsetWidth,padding:getComputedStyle(el).paddingInlineStart,radius:getComputedStyle(el).borderRadius}}});
  assert.equal(readFree.label.font,expected.previewLabel);assert.equal(readFree.title.font,21);assert.ok(readFree.body.length===2&&readFree.body.every(p=>p.font===expected.body&&!p.overflow));
  await free.scrollIntoViewIfNeeded();await page.screenshot({path:output+"/"+width+"-free.png"});
  const before=page.url();
  await page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).click();
  const paid=page.getByTestId("yearly-review-paid");await paid.waitFor();
  assert.equal(page.url(),before);
  const detail=await paid.evaluate(el=>{
   const style=p=>{const c=getComputedStyle(p);return {font:parseFloat(c.fontSize),weight:c.fontWeight,color:c.color,family:c.fontFamily,overflow:p.scrollWidth>p.clientWidth+1,text:p.textContent};};
   const sections=[...el.querySelectorAll("article[data-testid^=yearly-review-section-]")].map(s=>({label:style(s.querySelector("h3")),title:s.querySelector("h4")?style(s.querySelector("h4")):null,body:[...s.querySelectorAll("div.space-y-3 p")].map(style),tip:s.querySelector("aside p:last-child")?style(s.querySelector("aside p:last-child")):null,card:{width:s.offsetWidth,padding:getComputedStyle(s).paddingInlineStart,radius:getComputedStyle(s).borderRadius}}));
   const months=[...el.querySelectorAll('[aria-controls^="yearly-review-month-"]')].map(m=>({label:style(m.querySelector("span.flex-1 > span:first-child")),title:style(m.querySelector("span.flex-1 > span:nth-child(2)"))}));
   return {sections,months};
  });
  assert.equal(detail.sections.map(s=>s.label.text).join("|"),"연애운|금전운|직업운|건강운|대인운|학업운");
  assert.equal(detail.sections.filter(s=>s.title).length,4);
  for(const s of detail.sections){assert.equal(s.label.font,expected.fieldLabel);if(s.title){assert.equal(s.title.font,19);assert.ok(s.body.every(p=>p.font===expected.body&&!p.overflow));assert.equal(s.tip.font,expected.tip);}}
  assert.equal(detail.months.length,12);assert.ok(detail.months.every(m=>m.label.font===expected.monthLabel&&m.title.font===15));
  const headings=[readFree.title.text,...detail.sections.flatMap(s=>s.title?[s.title.text]:[]),...detail.months.map(m=>m.title.text)];
  if(mode!=="baseline"){assert.equal(new Set(headings).size,17);assert.ok(headings.filter(t=>/ 해$/.test(t)).length<3);}
  await paid.getByRole("heading",{name:"2027년 운세",exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:output+"/"+width+"-detail.png"});
  const months=paid.locator('[aria-controls^="yearly-review-month-"]');
  assert.equal(await months.count(),12);assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  const monthly=[];
  for(let i=0;i<12;i++){
   await months.nth(i).click();
   const panel=paid.locator("#yearly-review-month-"+(i+1));await panel.waitFor();
   const vals=await panel.evaluate(el=>{const style=p=>{const c=getComputedStyle(p);return {font:parseFloat(c.fontSize),weight:c.fontWeight,color:c.color,family:c.fontFamily,overflow:p.scrollWidth>p.clientWidth+1,text:p.textContent};};return {body:[...el.querySelectorAll("div.space-y-3 p")].map(style),tip:style(el.querySelector("aside p:last-child"))}});
   assert.ok(vals.body.every(p=>p.font===expected.body&&!p.overflow));assert.equal(vals.tip.font,expected.tip);
   monthly.push(vals);
   if(i===0){await panel.scrollIntoViewIfNeeded();await page.screenshot({path:output+"/"+width+"-monthly.png"});}
   await months.nth(i).click();assert.equal(await panel.count(),0);
  }
  assert.deepEqual(api,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  reports.push({width,manse:manseData,free:readFree,detail,monthly,headings,api,external,errors});
  console.log("TYPOGRAPHY PASS",JSON.stringify({mode,width,font:expected,headlines:headings,apiErrors:api.length,pageErrors:errors.length}));
  await ctx.close();
 }
 if(mode==="baseline")writeFileSync(baselinePath,JSON.stringify(reports));
 else{
  const original=JSON.parse(readFileSync(baselinePath,"utf8"));
  const compareStyles=(a,b,ignoreTitle=false)=>{assert.equal(a.weight,b.weight);assert.equal(a.color,b.color);assert.equal(a.family,b.family);if(!ignoreTitle)assert.equal(a.text,b.text);};
  const compareList=(a,b)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>compareStyles(x,b[i]));};
  for(let i=0;i<reports.length;i++){
   const a=original[i],b=reports[i];
   assert.equal(a.width,b.width);
   assert.deepEqual(a.manse.card,b.manse.card);assert.deepEqual(a.free.card,b.free.card);
   compareStyles(a.manse.birth,b.manse.birth);
   for(const key of ["pillars","gods","korean","hanja","rows"])compareList(a.manse[key],b.manse[key]);
   compareStyles(a.free.label,b.free.label);compareStyles(a.free.title,b.free.title,true);compareList(a.free.body,b.free.body);
   a.detail.sections.forEach((s,j)=>{const n=b.detail.sections[j];assert.deepEqual(s.card,n.card);compareStyles(s.label,n.label);if(s.title){compareStyles(s.title,n.title,true);compareList(s.body,n.body);compareStyles(s.tip,n.tip);}});
   a.detail.months.forEach((m,j)=>{compareStyles(m.label,b.detail.months[j].label);compareStyles(m.title,b.detail.months[j].title,true);compareList(a.monthly[j].body,b.monthly[j].body);compareStyles(a.monthly[j].tip,b.monthly[j].tip);});
  }
  console.log("VISUAL STYLE AND BODY INVARIANTS PASS",JSON.stringify({widths:reports.map(r=>r.width),cardWidthsPaddingRadiusIdentical:true,weightColorFamilyIdentical:true,renderedBodyExact:true}));
 }
}finally{writeFileSync(output+"/report.json",JSON.stringify(reports,null,2));await browser.close();}
