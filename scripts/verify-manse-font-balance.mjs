import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
const require=createRequire(join(process.env.RUNNER_TEMP,"browser","package.json"));
const {chromium}=require("playwright");
const base=process.env.PREVIEW_BASE, mode=process.env.TYPO_MODE, baselinePath=process.env.TYPO_BASELINE;
const out=process.env.EVIDENCE_DIR||"evidence";
assert.ok(base&&mode&&baselinePath);
mkdirSync(out,{recursive:true});
const browser=await chromium.launch(), reports=[];
const baseline=mode==="baseline";
const expected={title:baseline?13:16,birth:baseline?15:14,rows:baseline?13:12,situation:baseline?12:13,term:baseline?12:13,emoji:12,value:12,previewLabel:16,previewTitle:21,body:18};
try{
 for(const width of [320,390,430,1440]){
  const ctx=await browser.newContext({viewport:{width,height:width===1440?900:844},isMobile:width!==1440,hasTouch:width!==1440,locale:"ko-KR",timezoneId:"Asia/Seoul"});
  const errors=[],api=[],external=[];
  await ctx.route("**/*",r=>{const u=r.request().url();if(/\/api\/(auth|stones|saju)(\/|$)/.test(u)){api.push(u);return r.abort();}if(u.startsWith(base+"/")||/^(data:|blob:)/.test(u))return r.continue();external.push(u);return r.abort();});
  const page=await ctx.newPage();page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&/\/(image|font|_next)\//.test(r.url()))errors.push(r.status()+" "+r.url());});
  await page.clock.setFixedTime(new Date("2026-12-13T03:00:00Z"));
  await page.goto(base+"/saju/yearly/?year=2027&love=married&career=career_transition",{waitUntil:"networkidle"});
  const free=page.getByTestId("yearly-review-free");await free.waitFor();
  const manse=page.getByText("✦ 나의 만세력",{exact:true}).locator("..");
  const m=await manse.evaluate(el=>{
    const norm=t=>t.replace(/\s+/g," ").trim();
    const read=e=>{const c=getComputedStyle(e),r=e.getBoundingClientRect();return {text:norm(e.textContent),font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,color:c.color,family:c.fontFamily,align:c.textAlign,spacing:c.letterSpacing,overflow:e.scrollWidth>e.clientWidth+1,rect:{x:r.x,y:r.y,w:r.width,h:r.height},classes:e.className}};
    const ps=[...el.querySelectorAll("p")];
    const title=ps.find(p=>norm(p.textContent)==="✦ 나의 만세력");
    const birth=ps.find(p=>/\((양력|음력)\)/.test(p.textContent));
    const situation=ps.find(p=>norm(p.textContent)==="이번 운세에서 선택한 상황");
    const rows=[...el.querySelectorAll('[data-testid^="manse-info-"] p')];
    const terms=[...el.querySelectorAll("dt")],values=[...el.querySelectorAll("dd")];
    const stable=[...el.querySelectorAll("p,h2,dd")].filter(p=>![title,birth,situation,...rows].includes(p)).map(read);
    const geometry=e=>{const c=getComputedStyle(e);return {width:e.offsetWidth,padding:c.padding,margin:c.margin,border:c.border,radius:c.borderRadius,background:c.backgroundColor,shadow:c.boxShadow,gap:c.gap}};
    return {title:read(title),birth:read(birth),situation:read(situation),rows:rows.map(read),terms:terms.map(read),emojis:terms.map(t=>read(t.querySelector("span")??t)),values:values.map(read),stable,card:geometry(el),groups:[...el.querySelectorAll('[data-testid^="manse-info-"],dl,dl>div')].map(geometry),overlap:terms.some((t,i)=>{const a=t.getBoundingClientRect(),b=values[i].getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;})};
  });
  for(const k of ["title","birth","situation"])assert.equal(m[k].font,expected[k],k);
  assert.ok(m.rows.length>0&&m.rows.every(x=>x.font===expected.rows&&x.line==="19.5px"));
  assert.equal(m.birth.line,"22.5px");
  assert.equal(m.terms.length,2);assert.ok(m.terms.every(x=>x.font===expected.term));
  assert.ok(m.emojis.every(x=>x.font===12));assert.ok(m.values.every(x=>x.font===12));
  assert.ok(!m.overlap);assert.ok([m.title,m.birth,m.situation,...m.rows,...m.terms,...m.values,...m.stable].every(x=>!x.overflow));
  assert.equal(m.stable.filter(x=>x.font===24).length,8);
  await manse.scrollIntoViewIfNeeded();await manse.screenshot({path:out+"/"+width+"-manse.png",animations:"disabled"});
  const snapshot=async loc=>loc.evaluate(el=>{
    const norm=t=>t.replace(/\s+/g," ").trim();
    return {html:el.innerHTML,styles:[...el.querySelectorAll("p,h2,h3,h4,button,span")].map(e=>{const c=getComputedStyle(e);return {text:norm(e.textContent),font:c.fontSize,line:c.lineHeight,weight:c.fontWeight,color:c.color,family:c.fontFamily,classes:e.className}}),width:el.offsetWidth,padding:getComputedStyle(el).padding,radius:getComputedStyle(el).borderRadius};
  });
  const f=await snapshot(free);
  assert.equal(f.styles[0].font,"16px");assert.equal(f.styles.find(x=>x.classes.includes("text-[21px]")).font,"21px");
  assert.equal(await page.getByTestId("yearly-review-paid").count(),0);
  const url=page.url();
  await page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).click();
  const paid=page.getByTestId("yearly-review-paid");await paid.waitFor();assert.equal(page.url(),url);
  const month=paid.locator('[aria-controls^="yearly-review-month-"]');assert.equal(await month.count(),12);assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  // Open all months so that every existing paid title, paragraph and advice is compared.
  for(let i=0;i<12;i++)await month.nth(i).click();
  const p=await snapshot(paid);
  for(let i=0;i<12;i++)await month.nth(i).click();
  assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  // The ordinary (non-yearly) shared component must remain byte-for-byte identical in markup and styles.
  await page.evaluate(()=>localStorage.setItem("unlog-user",JSON.stringify({name:"테스트 프로필",birthDate:"2000-01-15",birthHour:13,birthMinute:0,birthTimeUnknown:false,calendarType:"solar",gender:"female"})));
  await page.goto(base+"/saju/detail/",{waitUntil:"networkidle"});
  const defaultManse=page.getByText("나의 만세력",{exact:true}).locator("..");await defaultManse.waitFor();
  const d=await snapshot(defaultManse);
  assert.deepEqual(api,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  reports.push({width,manse:m,free:f,paid:p,defaultManse:d});
  console.log("MANSE FONT PASS",JSON.stringify({mode,width,expected,rowsLineHeight:m.rows[0].line,birthLineHeight:m.birth.line,overlap:m.overlap,apiRequests:api.length,errors:errors.length}));
  await ctx.close();
 }
 if(baseline)writeFileSync(baselinePath,JSON.stringify(reports));
 else{
  const old=JSON.parse(readFileSync(baselinePath,"utf8"));
  const stableStyle=x=>({text:x.text,font:x.font,line:x.line,weight:x.weight,color:x.color,family:x.family,align:x.align,spacing:x.spacing,classes:x.classes});
  const compare=(a,b,keepLine=false)=>{for(const k of ["text","weight","color","family","align","spacing",...(keepLine?["line"]:[])])assert.equal(a[k],b[k],k);};
  for(let i=0;i<reports.length;i++){
   const a=old[i],b=reports[i];assert.equal(a.width,b.width);
   assert.deepEqual(a.free,b.free,"free unchanged");assert.deepEqual(a.paid,b.paid,"paid unchanged");assert.deepEqual(a.defaultManse,b.defaultManse,"default unchanged");
   const m=a.manse,n=b.manse;
   assert.deepEqual(m.card,n.card);assert.deepEqual(m.groups,n.groups);
   assert.deepEqual(m.stable.map(stableStyle),n.stable.map(stableStyle));assert.deepEqual(m.values.map(stableStyle),n.values.map(stableStyle));
   compare(m.title,n.title);compare(m.birth,n.birth,true);compare(m.situation,n.situation);
   m.rows.forEach((x,j)=>compare(x,n.rows[j],true));m.terms.forEach((x,j)=>compare(x,n.terms[j]));
  }
  console.log("ONLY REQUESTED FONT GROUPS CHANGED",JSON.stringify({widths:reports.map(x=>x.width),freeExact:true,paidExact:true,defaultManseExact:true,cardAndSpacingStylesExact:true,rowsLineHeightExact:true,allTextExact:true}));
 }
}finally{writeFileSync(out+"/report.json",JSON.stringify(reports,null,2));await browser.close();}
