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
const expected={title:16,previewLabel:16,birth:12,hanja:26,body:16};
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
    const boxData=p=>{const k=p.nextElementSibling;const group=p.parentElement;const box=group.classList.contains("w-full")?group.parentElement:group;const a=p.getBoundingClientRect(),b=k.getBoundingClientRect(),r=box.getBoundingClientRect();return {...geometry(box),height:box.offsetHeight,cssHeight:parseFloat(getComputedStyle(box).height),rectHeight:r.height,rectWidth:r.width,topSpace:a.top-r.top,bottomSpace:r.bottom-b.bottom,centerX:(a.left+a.right-r.left-r.right)/2,koreanCenterX:(b.left+b.right-r.left-r.right)/2,centerY:(a.top+b.bottom-r.top-r.bottom)/2,innerGap:b.top-a.bottom,korean:read(k),explicitGroup:box!==group,align:getComputedStyle(box).alignItems,justify:getComputedStyle(box).justifyContent};};
    return {emoji:[...el.querySelectorAll("dt")].map(e=>{const target=e.querySelector("span")??e;const c=getComputedStyle(target);return {font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,family:c.fontFamily,color:c.color};}),cardHeight:el.offsetHeight,contextRows:[...el.querySelectorAll("dl>div,dd")].map(e=>({...geometry(e),height:e.offsetHeight,x:e.offsetLeft,y:e.offsetTop})),title:read(title),birth:read(birth),hanja:hanja.map(read),boxes:hanja.map(boxData),stable:[...el.querySelectorAll("p,h2,dt,dd")].filter(p=>![title,birth,...hanja].includes(p)).map(read),card:geometry(el),groups:[...el.querySelectorAll('[data-testid^="manse-info-"],dl,dl>div')].map(geometry)};
  });
  assert.equal(m.title.font,expected.title);assert.equal(m.birth.font,expected.birth);assert.equal(m.birth.line,"22.5px");assert.equal(m.birth.spacing,"-0.525px");
  assert.equal(m.boxes.length,8);assert.ok(m.boxes.every(x=>x.korean.font===13&&x.innerGap===2&&Math.abs(x.centerX)<0.02&&Math.abs(x.koreanCenterX)<0.02));assert.ok(m.boxes.every(x=>x.cssHeight===m.boxes[0].cssHeight));
  assert.ok(m.boxes.every(x=>Math.abs(x.rectHeight-65.546875)<0.02));assert.ok(m.boxes.every(x=>x.explicitGroup&&x.align==="center"&&x.justify==="center"&&Math.abs(x.centerY)<0.02&&Math.abs(x.topSpace-x.bottomSpace)<0.04));
  assert.equal(m.hanja.length,8);assert.ok(m.hanja.every(x=>x.font===expected.hanja&&x.line==="24px"));
  console.log("PILLAR CENTER PASS",JSON.stringify({mode,width,birth:m.birth.font,hanja:m.hanja.map(x=>x.font),korean:m.boxes.map(x=>x.korean.font),boxHeight:m.boxes.map(x=>x.rectHeight),boxWidth:m.boxes.map(x=>x.rectWidth),top:m.boxes.map(x=>x.topSpace),bottom:m.boxes.map(x=>x.bottomSpace),centerY:m.boxes.map(x=>x.centerY),centerX:m.boxes.map(x=>x.centerX)}));
  assert.ok([m.title,m.birth,...m.hanja,...m.stable].every(x=>!x.overflow));
  const labels=m.stable.filter(x=>["이번 운세에서 선택한 상황","💖 연애","✨ 일·진로"].includes(x.text));
  const values=m.stable.filter(x=>["결혼 생활 중이에요","이직·퇴사를 고민 중이에요"].includes(x.text));
  assert.equal(labels.length,3);assert.equal(values.length,2);assert.ok(labels.every(x=>x.font===14&&x.line==="18px"));assert.ok(values.every(x=>x.font===13&&x.line==="18px"));assert.equal(m.emoji.length,2);assert.ok(m.emoji.every(x=>x.font===13));
  console.log("CONTEXT FONT PASS",JSON.stringify({mode,width,labels:labels.map(x=>[x.text,x.font]),values:values.map(x=>[x.text,x.font]),emoji:m.emoji.map(x=>x.font)}));
  await manse.scrollIntoViewIfNeeded();await manse.screenshot({path:out+"/"+width+"-manse.png",animations:"disabled"});
  const snapshot=async loc=>loc.evaluate(el=>{
    const norm=t=>t.replace(/\s+/g," ").trim();
    const read=e=>{const c=getComputedStyle(e);return {text:norm(e.textContent),font:parseFloat(c.fontSize),line:c.lineHeight,weight:c.fontWeight,color:c.color,family:c.fontFamily,align:c.textAlign,spacing:c.letterSpacing,margin:c.margin,overflow:e.scrollWidth>e.clientWidth+1,body:e.tagName==="P"&&e.parentElement.classList.contains("space-y-3")&&e.parentElement.classList.contains("break-keep")}};
    const geometry=e=>{const c=getComputedStyle(e);return {width:e.offsetWidth,padding:c.padding,radius:c.borderRadius,background:c.backgroundColor,margin:c.margin}};
    return {styles:[...el.querySelectorAll("p,h2,h3,h4,button,span")].map(read),geometry:[el,...el.querySelectorAll("section,article,aside,div.space-y-3")].map(geometry)};
  });
  const f=await snapshot(free);const freeHeight=await free.evaluate(el=>el.getBoundingClientRect().height);const headline=f.styles[1].text;const body=f.styles.filter(x=>x.body).map(x=>x.text).join("\n\n");if(!baseline){assert.ok(headline.length>=25&&headline.length<=40&&!f.styles[1].overflow);assert.ok(body.length>=180&&body.length<=250);}
  console.log("FREE PREVIEW COPY",JSON.stringify({mode,width,headline,body,length:body.length,headlineLength:headline.length,freeHeight}));
  assert.equal(f.styles[0].font,16);assert.equal(f.styles[1].font,20);assert.equal(f.styles[1].line,"30.45px");assert.ok(f.styles.filter(x=>x.body).length===2&&f.styles.filter(x=>x.body).every(x=>x.font===expected.body&&x.line==="31.5px"&&!x.overflow));
  await free.scrollIntoViewIfNeeded();await free.screenshot({path:out+"/"+width+"-free.png",animations:"disabled"});
  assert.equal(await page.getByTestId("yearly-review-paid").count(),0);
  const locked=await snapshot(page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).locator("xpath=ancestor::section[1]").first());const lockedLabels=locked.styles.filter(x=>["연애운","애정운","금전운","직업운","건강운","대인운","학업운","월별 운세"].includes(x.text)).map(x=>x.text);assert.deepEqual(lockedLabels,["애정운","금전운","직업운","건강운","대인운","학업운","월별 운세"]);
  const url=page.url();await page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).click();
  const paid=page.getByTestId("yearly-review-paid");await paid.waitFor();assert.equal(page.url(),url);
  const month=paid.locator('[aria-controls^="yearly-review-month-"]');assert.equal(await month.count(),12);assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  for(let i=0;i<12;i++)await month.nth(i).click();
  const p=await snapshot(paid);
  const originalCards={};for(const key of ["love","money","career","condition"])originalCards[key]=await snapshot(paid.getByTestId("yearly-review-section-"+key));
  const monthly=await snapshot(paid.locator('section[aria-labelledby="yearly-review-month-title"]'));
  const newCards={};for(const key of ["social","study"]){
   const loc=paid.getByTestId("yearly-review-section-"+key);const card=await snapshot(loc);
   const paragraphs=card.styles.filter(x=>x.body);const title=card.styles.find(x=>x.font===19);
   {
    assert.equal(paragraphs.length,4);assert.ok(paragraphs.every(x=>x.font===16&&x.line==="31.5px"&&!x.overflow));
    const body=paragraphs.map(x=>x.text).join("\n\n");assert.ok(body.length>=500&&body.length<=800);assert.ok(title&&title.font===19&&!title.overflow);
    assert.equal(card.styles.find(x=>x.text==="실생활 조언").font,15);assert.equal(card.styles.at(-1).font,17);
    assert.deepEqual(card.geometry[0],{...originalCards.love.geometry[0],margin:key==="study"?"0px":originalCards.love.geometry[0].margin});
    console.log("NEW FIELD LIVE",JSON.stringify({mode,width,key,headline:title.text,body,length:body.length,tip:card.styles.at(-1).text,font:16,line:"31.5px",paragraphs:4}));
    await loc.screenshot({path:out+"/"+width+"-"+key+".png",animations:"disabled"});
   }
   newCards[key]=card;
  }
  const fieldTitles=await paid.locator('[data-testid^="yearly-review-section-"] h3').evaluateAll(es=>es.map(e=>({text:e.textContent,font:parseFloat(getComputedStyle(e).fontSize),line:getComputedStyle(e).lineHeight})));
  assert.deepEqual(fieldTitles.map(x=>x.text),["애정운","금전운","직업운","건강운","대인운","학업운"]);assert.ok(fieldTitles.every(x=>x.font===16&&x.line==="27px"));
  const coreTitles=await paid.locator('[data-testid^="yearly-review-section-"] h4').evaluateAll(es=>es.map(e=>{const c=getComputedStyle(e);return {text:e.textContent,font:parseFloat(c.fontSize),line:c.lineHeight,lines:Math.round(e.getBoundingClientRect().height/parseFloat(c.lineHeight)),overflow:e.scrollWidth>e.clientWidth+1};}));
  assert.equal(coreTitles.length,6);assert.ok(coreTitles.every(x=>x.font===19&&!x.overflow));if(!baseline)assert.ok(coreTitles.every(x=>x.text.length>=20&&x.text.length<=30));
  console.log("FIELD TITLE LIVE VALUES",JSON.stringify({mode,width,freeLabel:f.styles[0].font,freeHeadline:f.styles[1].font,fieldTitles,coreTitles,lockedLabels}));
  assert.ok(p.styles.filter(x=>x.body).length>=16&&p.styles.filter(x=>x.body).every(x=>x.font===expected.body&&x.line==="31.5px"&&!x.overflow));
  console.log("BODY FONT PASS",JSON.stringify({mode,width,free:f.styles.filter(x=>x.body).map(x=>x.font),paid:p.styles.filter(x=>x.body).map(x=>x.font),lineHeight:[...new Set([...f.styles,...p.styles].filter(x=>x.body).map(x=>x.line))],paragraphCount:f.styles.filter(x=>x.body).length+p.styles.filter(x=>x.body).length,freeTitle:f.styles[1].font,fieldTitle:p.styles.find(x=>x.text==="연애운")?.font,allSixSectionsPresent:true}));
  await paid.getByTestId("yearly-review-section-love").screenshot({path:out+"/"+width+"-paid.png",animations:"disabled"});
  await paid.locator("#yearly-review-month-1").screenshot({path:out+"/"+width+"-month.png",animations:"disabled"});
  for(let i=0;i<12;i++)await month.nth(i).click();
  assert.equal(await paid.locator('[aria-expanded="true"]').count(),0);
  await page.evaluate(()=>localStorage.setItem("unlog-user",JSON.stringify({name:"테스트 프로필",birthDate:"2000-01-15",birthHour:13,birthMinute:0,birthTimeUnknown:false,calendarType:"solar",gender:"female"})));
  await page.goto(base+"/saju/detail/",{waitUntil:"networkidle"});
  const defaultManse=page.getByText("나의 만세력",{exact:true}).locator("..");await defaultManse.waitFor();
  const d=await snapshot(defaultManse);
  assert.deepEqual(api,[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  reports.push({width,manse:m,free:f,paid:p,defaultManse:d,freeHeight,headline,body,locked,fieldTitles,coreTitles,originalCards,monthly,newCards});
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
   assert.deepEqual(m,n,"all manse and context dimensions and styles unchanged");
   const stylesOnly=o=>({geometry:o.geometry,styles:o.styles.map(({text,...rest})=>rest)});
   if(mode==="live"){
    assert.deepEqual(a.free,b.free);assert.deepEqual(a.originalCards,b.originalCards);assert.deepEqual(a.newCards,b.newCards);assert.deepEqual(a.monthly,b.monthly);
   }else{
    assert.deepEqual(stylesOnly(a.free),stylesOnly(b.free),"free card style unchanged");assert.notEqual(a.body,b.body);
    for(const key of ["love","money","career","condition"])assert.deepEqual(stylesOnly(a.originalCards[key]),stylesOnly(b.originalCards[key]),key+" styles unchanged");
    for(const key of ["social","study"])assert.deepEqual(stylesOnly(a.newCards[key]),stylesOnly(b.newCards[key]),key+" styles unchanged");
    assert.deepEqual(stylesOnly(a.monthly),stylesOnly(b.monthly),"monthly accordion styles unchanged");
   }
   assert.deepEqual(a.locked,b.locked);assert.deepEqual(a.fieldTitles,b.fieldTitles);
   assert.deepEqual(a.defaultManse,b.defaultManse,"default manse unchanged");
  }
  console.log("READING POLICY BROWSER PASS",JSON.stringify({mode,widths:reports.map(x=>x.width),stylesExact:true,liveCopyExact:mode==="live",lockedExact:true,manseExact:true,allSixSections:true}));
 }
}finally{writeFileSync(out+"/report.json",JSON.stringify(reports,null,2));await browser.close();}
