import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {join} from "node:path";
import {mkdirSync,writeFileSync} from "node:fs";
const require=createRequire(join(process.env.RUNNER_TEMP,"browser","package.json"));
const {chromium,devices}=require("playwright");
const base=process.env.PREVIEW_BASE;
assert.ok(base);
const output=process.env.EVIDENCE_DIR||"evidence";
mkdirSync(output,{recursive:true});
const browser=await chromium.launch();
const report=[];
try{
 for(const config of [
  {name:"mobile",options:{...devices["iPhone 13"],locale:"ko-KR",timezoneId:"Asia/Seoul"}},
  {name:"desktop",options:{viewport:{width:1440,height:900},locale:"ko-KR",timezoneId:"Asia/Seoul"}}
 ]){
  const context=await browser.newContext(config.options);
  const errors=[],api=[],external=[];
  await context.route("**/*",r=>{
   const url=r.request().url();
   if(/\/api\/(auth|stones|saju)(\/|$)/.test(url)){api.push(url);return r.abort();}
   if(url.startsWith(base+"/")||/^(data:|blob:)/.test(url))return r.continue();
   external.push(url);return r.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&/\/(image|font|_next)\//.test(r.url()))errors.push(r.status()+" "+r.url());});
  await page.clock.setFixedTime(new Date("2026-12-13T03:00:00Z"));
  assert.ok((await page.goto(base+"/saju/",{waitUntil:"networkidle"}))?.ok());
  await page.getByRole("button",{name:"신년운세",exact:true}).click();
  await page.getByRole("heading",{name:"테스트 프로필",exact:true}).waitFor();
  await page.getByText("TEST · 신년운세 화면 검수 전용",{exact:true}).waitFor();
  assert.equal(await page.getByRole("radio").count(),14);
  await page.getByRole("button",{name:"2027년 선택",exact:true}).click();
  await page.getByRole("radio",{name:"연애 중이에요",exact:true}).click();
  await page.getByRole("radio",{name:"직장 생활 중이에요",exact:true}).click();
  await page.getByRole("button",{name:"운세 살짝 살펴보기"}).click();
  await page.getByText("✦ 2027년 미리보기",{exact:true}).waitFor();
  await page.getByText("✦ 나의 만세력",{exact:true}).waitFor();
  const before=page.url();
  const button=page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true});
  await button.waitFor();
  assert.ok(await button.isEnabled());
  await button.scrollIntoViewIfNeeded();
  await page.screenshot({path:output+"/"+config.name+"-before.png"});
  await button.click();
  await page.getByText("올해의 핵심 흐름",{exact:true}).waitFor();
  assert.equal(page.url(),before);
  await page.getByText("✦ 2027년 미리보기",{exact:true}).waitFor();
  await page.getByText("연애 중이에요",{exact:true}).waitFor();
  await page.getByText("직장 생활 중이에요",{exact:true}).waitFor();
  assert.equal(await page.locator('[data-unlock-id="demo-year-2027"]').count(),1);
  assert.equal(await button.count(),0);
  await page.getByText("올해의 핵심 흐름",{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:output+"/"+config.name+"-detail.png"});
  await page.getByRole("link",{name:"기존 해금 화면 (테스트)"}).click();
  await page.getByText("올해의 핵심 흐름",{exact:true}).waitFor();
  assert.equal(await page.locator('[data-unlock-id="demo-year-2027"]').count(),1);
  await page.goto(before,{waitUntil:"networkidle"});
  await page.getByRole("button",{name:"운석 1개로 전체 운세 보기",exact:true}).waitFor();
  assert.equal(await page.getByText("올해의 핵심 흐름",{exact:true}).count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(api,[]);assert.deepEqual(external,[]);
  report.push({device:config.name,base,inlineUnlock:true,sameUrl:true,contextPreserved:true,originalDetail:true,legacyEntitlementShared:true,reloadResets:true,apiRequests:api,externalRequests:external,pageErrors:errors});
  console.log("INLINE UNLOCK PASS",JSON.stringify(report.at(-1)));
  await context.close();
 }
}finally{writeFileSync(output+"/report.json",JSON.stringify(report,null,2));await browser.close();}
