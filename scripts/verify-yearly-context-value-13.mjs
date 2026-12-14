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
const expected={title:16,previewLabel:16,birth:13,hanja:25,body:17};
try{
 for(const width of [320,390,430,1440]){
  const ctx=await browser.newContext({viewport:{width,height:width===1440?900:844},isMobile:width!==1440,hasTouch:width!==1440,locale:"ko-KR",timezoneId:"Asia/Seoul"});
  const errors=[],api=[],external=[];
  await ctx.route("**/*",r=>{const u=r.request().url();if(/\/api\/(auth|stones|saju)(\/|$)/.test(u)){api.push(u);return r.abort();}if(u.startsWith(base+"/")||/^(data:|blob:)/.test(u))return r.continue();external.push(u);return r.abort();});
  const page=await ctx.newPage();page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&/\/(image|font|_next)\//.test(r.url()))errors.push(r.status()+" "+r.url());});
  await page.clock.setFixedTime(new Date("2026-12-13T03:00:00Z"));
  assert.ok((await page.goto(base+"/saju/yearly/?year=2027&love=married&career=career_transition",{waitUntil:"networkidle"}))?.ok());
  const free=page.getByTestId("yearly-review-free");await free.waitFor();
  const manse=page.getByText("✦ 나의 만세력",{exact:true}).locator("..");
  const m=await manse.evaluate(el=>{
    const norm=t=>t.replace(/\s+/g," ").trim();
    const read=e=>{const c=getComputedStyle(e);return {text:norm(e.textContent),font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,color:c.color,family:c.fontFamily,align:c.textAlign,spacing:c.letterSpacing,overflow:e.scrollWidth>e.clientWidth+1}};
    const ps=[...el.querySelectorAll("p")];
    const title=ps.find(p=>norm(p.textContent)==="✦ 나의 만세력");
    const birth=ps.find(p=>/\((양력|음력)\)/.test(p.textContent));
    const hanja=ps.filter(p=>p.className.includes("text-[#30286D]")&&/^[\u3400-\u9fff]$/.test(norm(p.textContent)));
    const geometry=e=>{const c=getComputedStyle(e);return {width:e.offsetWidth,padding:c.padding,margin:c.margin,border:c.border,radius:c.borderRadius,background:c.backgroundColor,shadow:c.boxShadow,gap:c.gap}};
    return {emoji:[...el.querySelectorAll("dt")].map(e=>{const target=e.querySelector("span")??e;const c=getComputedStyle(target);return {font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,family:c.fontFamily,color:c.color};}),cardHeight:el.offsetHeight,contextRows:[...el.querySelectorAll("dl>div,dd")].map(e=>({...geometry(e),height:e.offsetHeight,x:e.offsetLeft,y:e.offsetTop})),title:read(title),birth:read(birth),hanja:hanja.map(read),boxes:hanja.map(p=>({...geometry(p.parentElement),height:p.parentElement.offsetHeight,cssHeight:parseFloat(getComputedStyle(p.parentElement).height),topPadding:parseFloat(getComputedStyle(p.parentElement).paddingTop),bottomPadding:parseFloat(getComputedStyle(p.parentElement).paddingBottom),innerGap:parseFloat(getComputedStyle(p.nextElementSibling).marginTop),korean:read(p.nextElementSibling)})),stable:[...el.querySelectorAll("p,h2,dt,dd")].filter(p=>![title,birth,...hanja].includes(p)).map(read),card:geometry(el),groups:[...el.querySelectorAll('[data-testid^="manse-info-"],dl,dl>div')].map(geometry)};
  });
  assert.equal(m.title.font,expected.title);assert.equal(m.birth.font,expected.birth);assert.equal(m.birth.line,"22.5px");assert.equal(m.birth.spacing,"-0.525px");
  assert.equal(m.boxes.length,8);assert.ok(m.boxes.every(x=>x.topPadding===8.25&&x.bottomPadding===x.topPadding&&x.korean.font===13&&x.innerGap===2));assert.ok(m.boxes.every(x=>x.cssHeight===m.boxes[0].cssHeight));assert.equal(m.hanja.length,8);assert.ok(m.hanja.every(x=>x.font===expected.hanja&&x.line==="24px"));
  assert.ok([m.title,m.birth,...m.hanja,...m.stable].every(x=>!x.overflow));
  const labels=m.stable.filter(x=>["이번 운세에서 선택한 상황","💖 연애","✨ 일·진로"].includes(x.text));
  const values=m.stable.filter(x=>["결혼 생활 중이에요","이직·퇴사를 고민 중이에요"].includes(x.text));
  assert.equal(labels.length,3);assert.equal(values.length,2);assert.ok(labels.every(x=>x.font===14&&x.line==="18px"));assert.ok(values.every(x=>x.font===(baseline?12:13)&&x.line==="18px"));assert.equal(m.emoji.length,2);assert.ok(m.emoji.every(x=>x.font===13));
  console.log("CONTEXT FONT PASS",JSON.stringify({mode,width,labels:labels.map(x=>[x.text,x.font]),values:values.map(x=>[x.text,x.font]),emoji:m.emoji.map(x=>x.font)}));
  await manse.scrollIntoViewIfNeeded();await manse.screenshot({path:out+"/"+width+"-manse.png",animations:"disabled"});
  const snapshot=async loc=>loc.evaluate(el=>{
    const norm=t=>t.replace(/\s+/g," ").trim();
    const read=e=>{const c=getComputedStyle(e);return {text:norm(e.textContent),font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,color:c.color,family:c.fontFamily,align:c.textAlign,spacing:c.letterSpacing,overflow:e.scrollWidth>e.clientWidth+1,body:e.tagName==="P"&&e.parentElement.classList.contains("space-y-3")&&e.parentElement.classList.contains("break-keep")}};
    const geometry=e=>{const c=getComputedStyle(e);return {width:e.offsetWidth,padding:c.padding,radius:c.borderRadius,background:c.backgroundColor,margin:c.margin}};
    return {styles:[...el.querySelectorAll("p,h2,h3,h4,button,span")].map(read),geometry:[el,...el.querySelectorAll("section,article,aside,div.space-y-3")].map(geometry)};
  });
  const f=await snapshot(free);
  assert.equal(f.styles[0].font,16);assert.equal(f.styles[1].font,21);assert.ok(f.styles.filter(x=>x.body).length===2&&f.styles.filter(x=>x.body).every(x=>x.font===expected.body&&x.line==="31.5px"&&!x.overflow));
  await free.scrollIntoViewIfNeeded();await free.screenshot({path:out+"/"+width+"-free.png",animations:"disabled"});
  assert.equal(await page.getByTestId("yearly-review-paid").count(),0);
  const url=page.url();await page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).click();
  const paid=page.getByTestId("yearly-review-paid");await paid.waitFor();assert.equal(page.url(),url);
  const month=paid.locator('[aria-controls^="yearly-review-month-"]');assert.equal(await month.count(),12);assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  for(let i=0;i<12;i++)await month.nth(i).click();
  const p=await snapshot(paid);
  assert.ok(p.styles.filter(x=>x.body).length>=16&&p.styles.filter(x=>x.body).every(x=>x.font===expected.body&&x.line==="31.5px"&&!x.overflow));
  await paid.getByTestId("yearly-review-section-love").screenshot({path:out+"/"+width+"-paid.png",animations:"disabled"});
  await paid.locator("#yearly-review-month-1").screenshot({path:out+"/"+width+"-month.png",animations:"disabled"});
  for(let i=0;i<12;i++)await month.nth(i).click();
  assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  // Every choice in each independent row is checked on every viewport.
  const loveChoices=[["new_connection","새로운 만남을 원해요"],["prefer_single","지금은 혼자가 좋아요"],["interested_person","마음 가는 사람이 있어요"],["dating","연애 중이에요"],["engaged","결혼을 앞두고 있어요"],["married","결혼 생활 중이에요"],["fresh_start","이별 후 새출발 중이에요"]];
  const careerChoices=[["student","학생이에요"],["job_seeking","취업 준비 중이에요"],["employed","직장 생활 중이에요"],["career_transition","이직·퇴사를 고민 중이에요"],["freelance_self_employed","프리랜서·자영업 중이에요"],["homemaker","주부예요"],["retired","은퇴했어요"]];
  const choices=[];
  for(let i=0;i<7;i++){
    const [lk,lt]=loveChoices[i], [ck,ct]=careerChoices[i];
    await page.goto(base+"/saju/yearly/?year=2027&love="+lk+"&career="+ck,{waitUntil:"domcontentloaded"});
    await page.getByTestId("yearly-review-free").waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const choice=await page.getByText("✦ 나의 만세력",{exact:true}).locator("..").evaluate(el=>[...el.querySelectorAll("dl>div")].map(row=>{
      const dt=row.querySelector("dt"),dd=row.querySelector("dd"),c=getComputedStyle(dd),a=dt.getBoundingClientRect(),b=dd.getBoundingClientRect(),r=row.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(dd);const t=range.getBoundingClientRect();
      return {text:dd.textContent.trim(),font:parseFloat(c.fontSize),line:c.lineHeight,overflow:dd.scrollWidth>dd.clientWidth+1||t.left<b.left-1||t.right>b.right+1||t.top<b.top-1||t.bottom>b.bottom+1||b.left<r.left-1||b.right>r.right+1,overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,padding:c.padding,border:c.border,radius:c.borderRadius,background:c.backgroundColor,weight:c.fontWeight,family:c.fontFamily,color:c.color,align:c.textAlign,wrapped:b.top>=a.bottom-1,rightInset:Math.round((r.right-b.right)*100)/100};
    }));
    assert.deepEqual(choice.map(x=>x.text),[lt,ct]);
    assert.ok(choice.every(x=>x.font===(baseline?12:13)&&x.line==="18px"&&!x.overflow&&!x.overlap),JSON.stringify(choice));
    choices.push(...choice);
  }
  console.log("ALL CHOICE VALUES PASS",JSON.stringify({mode,width,count:choices.length,font:baseline?12:13,overflow:0,overlap:0}));
  await page.evaluate(()=>localStorage.setItem("unlog-user",JSON.stringify({name:"테스트 프로필",birthDate:"2000-01-15",birthHour:13,birthMinute:0,birthTimeUnknown:false,calendarType:"solar",gender:"female"})));
  await page.goto(base+"/saju/detail/",{waitUntil:"networkidle"});
  const defaultManse=page.getByText("나의 만세력",{exact:true}).locator("..");await defaultManse.waitFor();
  const d=await snapshot(defaultManse);
  assert.deepEqual(api,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  reports.push({width,manse:m,free:f,paid:p,defaultManse:d,choices});
  console.log("MANSE SPACING PASS",JSON.stringify({mode,width,computed:{title:m.title.font,previewLabel:f.styles[0].font,birth:m.birth.font,hanja:m.hanja.map(x=>x.font),body:f.styles.filter(x=>x.body).map(x=>x.font),paidBody:[...new Set(p.styles.filter(x=>x.body).map(x=>x.font))]},boxes:m.boxes.map(x=>({height:x.cssHeight,offsetHeight:x.height,width:x.width,padding:x.padding,korean:x.korean.font,innerGap:x.innerGap})),bodyLine:"31.5px",hanjaLine:"24px",birthLine:"22.5px",apiRequests:api.length,errors:errors.length}));
  await ctx.close();
 }
 if(baseline)writeFileSync(baselinePath,JSON.stringify(reports));
 else{
  const old=JSON.parse(readFileSync(baselinePath,"utf8"));
  const stable=x=>{const {overflow,...rest}=x;return rest;};
  const allowed=(x,y,delta,keepLine=true)=>{const a=stable(x),b=stable(y);assert.equal(b.font,a.font+delta);delete a.font;delete b.font;if(!keepLine){delete a.line;delete b.line;}assert.deepEqual(a,b);};
  for(let i=0;i<reports.length;i++){
   const a=old[i],b=reports[i];assert.equal(a.width,b.width);
   const m=a.manse,n=b.manse;
   assert.deepEqual(stable(m.title),stable(n.title));assert.deepEqual(stable(m.birth),stable(n.birth));assert.deepEqual(m.hanja.map(stable),n.hanja.map(stable));
   assert.deepEqual(m.boxes,n.boxes);assert.deepEqual(m.card,n.card);assert.deepEqual(m.groups,n.groups);assert.equal(m.cardHeight,n.cardHeight);m.contextRows.forEach((x,j)=>{const y=n.contextRows[j];if(j%2===1){const keep=({width,x,...rest})=>rest;assert.deepEqual(keep(x),keep(y),"value box styling, height and vertical position unchanged");assert.ok(y.width>=x.width);}else assert.deepEqual(x,y);});assert.deepEqual(m.emoji,n.emoji);
   assert.equal(m.stable.length,n.stable.length);
   m.stable.forEach((x,j)=>{const y=n.stable[j];if(["결혼 생활 중이에요","이직·퇴사를 고민 중이에요"].includes(x.text))allowed(x,y,1);else assert.deepEqual(stable(x),stable(y));});
   for(const k of ["free","paid"]){assert.deepEqual(a[k].geometry,b[k].geometry);assert.equal(a[k].styles.length,b[k].styles.length);a[k].styles.forEach((x,j)=>{const y=b[k].styles[j];assert.deepEqual(stable(x),stable(y));});}
   assert.deepEqual(a.defaultManse,b.defaultManse,"default manse unchanged");assert.equal(a.choices.length,14);assert.deepEqual(a.choices.map(x=>({...x,font:13})),b.choices,"all choice styles and row alignment unchanged");
  }
  console.log("ONLY RIGHT CONTEXT VALUES CHANGED",JSON.stringify({widths:reports.map(x=>x.width),allTextExact:true,allOtherFontStylesExact:true,cardAndRowGeometryExact:true,rightBoxPaddingBorderHeightExact:true,left14px:true,emoji13px:true,defaultManseExact:true}));
 }
}finally{writeFileSync(out+"/report.json",JSON.stringify(reports,null,2));await browser.close();}
