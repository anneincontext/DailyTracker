import { chromium } from 'playwright';

const url = 'file://' + process.cwd() + '/index.html';
const errors = [];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'zh-CN', timezoneId:'Asia/Singapore' });
const page = await ctx.newPage();
page.on('console', m => { if (m.type()==='error') errors.push('console: '+m.text()); });
page.on('pageerror', e => errors.push('pageerror: '+e.message));

// ---- seed ~7 weeks of realistic data
await page.addInitScript(() => {
  const p2 = n => n<10?'0'+n:''+n;
  const dk = d => d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
  const uid = () => Math.random().toString(36).slice(2,10);
  const events = [], periods = [];
  const today = new Date();
  for (let back=48; back>=0; back--) {
    const d = new Date(today); d.setDate(d.getDate()-back); d.setHours(0,0,0,0);
    const water = Math.floor(Math.random()*11);
    for (let i=0;i<water;i++) events.push({id:uid(), type:'water', ts: d.getTime()+(8+i)*3600000, ml:[200,250,350,500][Math.floor(Math.random()*4)]});
    const pee = 2+Math.floor(Math.random()*8);
    for (let i=0;i<pee;i++) events.push({id:uid(), type:'pee', ts: d.getTime()+(7+i)*3600000+600000});
    if (back%4===0) events.push({id:uid(), type:'hair', ts: d.getTime()+21*3600000});
    if (Math.random()<0.75) events.push({id:uid(), type:'poop', ts: d.getTime()+8*3600000+1800000, tag:['顺畅','偏硬','偏软',''][Math.floor(Math.random()*4)], remark: Math.random()<0.25?'昨天吃辣了':''});
  }
  const mk = (s,e)=>{ const a=new Date(today); a.setDate(a.getDate()-s); const b=new Date(today); b.setDate(b.getDate()-e); return {id:uid(), start:dk(a), end:dk(b), flow:'正常', remark:''}; };
  periods.push(mk(45,40), mk(17,12));
  events.push({id:uid(), type:'water', ts: today.getTime()-3600000});
  localStorage.setItem('daily-log-v1', JSON.stringify({v:1, events, periods, settings:{cup:250}}));
});

await page.goto(url);
await page.waitForTimeout(400);
await page.screenshot({path:'./shots/shot-1-today.png', fullPage:true});

// tap water card -> +1 and toast
const before = await page.locator('[data-add="water"] .val').innerText();
await page.locator('[data-add="water"]').click();
await page.waitForTimeout(250);
const after = await page.locator('[data-add="water"] .val').innerText();
console.log('water card:', before.trim(), '->', after.trim());
await page.screenshot({path:'./shots/shot-2-toast.png'});
// undo
await page.locator('#toast-undo').click();
await page.waitForTimeout(200);
console.log('after undo:', (await page.locator('[data-add="water"] .val').innerText()).trim());

// long-press water card -> volume sheet
await page.locator('[data-add="water"]').hover();
await page.mouse.down(); await page.waitForTimeout(750); await page.mouse.up();
await page.waitForTimeout(400);
await page.screenshot({path:'./shots/shot-13-water.png'});
await page.locator('[data-cup="500"]').click();
await page.locator('#f-def').check();
await page.locator('#f-ok').click();
await page.waitForTimeout(350);
console.log('water card after 500ml:', (await page.locator('[data-add="water"] .val').innerText()).trim().replace(/\n/g,''));
console.log('default cup now:', await page.evaluate(()=>JSON.parse(localStorage.getItem('daily-log-v1')).settings.cup));
await page.screenshot({path:'./shots/shot-14-today-ml.png', fullPage:true});

// poop sheet
await page.locator('[data-add="poop"]').click();
await page.waitForTimeout(400);
await page.screenshot({path:'./shots/shot-3-poop.png'});
await page.locator('[data-tag="顺畅"]').click();
await page.locator('#f-rm').fill('测试备注');
await page.locator('#f-ok').click();
await page.waitForTimeout(300);

// period sheet
await page.locator('[data-period]').click();
await page.waitForTimeout(400);
await page.screenshot({path:'./shots/shot-4-period.png'});
await page.locator('#f-ok').click();
await page.waitForTimeout(300);
await page.screenshot({path:'./shots/shot-5-today-period.png', fullPage:true});

// month
await page.locator('#tabbar button[data-view="month"]').click();
await page.waitForTimeout(400);
await page.screenshot({path:'./shots/shot-6-month.png', fullPage:true});
// switch metric
await page.locator('[data-metric="pee"]').click();
await page.waitForTimeout(250);
await page.screenshot({path:'./shots/shot-7-month-pee.png', fullPage:true});
// prev month
await page.locator('#m-prev').click();
await page.waitForTimeout(250);
await page.screenshot({path:'./shots/shot-8-prevmonth.png', fullPage:true});
await page.locator('#m-next').click();
await page.waitForTimeout(250);

// day detail: click a cell with data
const cells = page.locator('.cell[data-day]');
const n = await cells.count();
await cells.nth(9).click();
await page.waitForTimeout(450);
await page.screenshot({path:'./shots/shot-9-day.png'});
await page.locator('#backdrop').click({position:{x:195,y:40}});
await page.waitForTimeout(300);

// data tab
await page.locator('#tabbar button[data-view="data"]').click();
await page.waitForTimeout(350);
await page.screenshot({path:'./shots/shot-10-data.png', fullPage:true});

// persistence check
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('daily-log-v1')));
console.log('persisted events:', stored.events.length, 'periods:', stored.periods.length,
            'active period end:', stored.periods[stored.periods.length-1].end);

// dark mode
const dark = await browser.newContext({viewport:{width:390,height:844}, deviceScaleFactor:2, colorScheme:'dark', locale:'zh-CN', timezoneId:'Asia/Singapore'});
const dp = await dark.newPage();
await dp.addInitScript(() => {});
await dp.goto(url);
await dp.evaluate(d => localStorage.setItem('daily-log-v1', JSON.stringify(d)), stored);
await dp.reload();
await dp.waitForTimeout(400);
await dp.screenshot({path:'./shots/shot-11-dark-today.png', fullPage:true});
await dp.locator('#tabbar button[data-view="month"]').click();
await dp.waitForTimeout(350);
await dp.screenshot({path:'./shots/shot-12-dark-month.png', fullPage:true});

// overflow check
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
console.log('horizontal overflow:', overflow);
const lg = await dp.evaluate(()=>[0,1,2,3,4].map(i=>getComputedStyle(document.getElementById('lg'+i)).backgroundColor));
console.log('dark legend ramp:', lg.join(' | '));
const numColors = await dp.evaluate(()=>['lv0','lv1','lv2','lv3','lv4'].map(c=>{const el=document.querySelector('.cell.'+c+' .num'); return c+'='+(el?getComputedStyle(el).color:'n/a');}));
console.log('dark num colors:', numColors.join(' | '));
await page.locator('#tabbar button[data-view="month"]').click(); await page.waitForTimeout(300);
await page.locator('.cell[data-day]').last().click(); await page.waitForTimeout(300);
const legacy = await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('daily-log-v1'));const e=d.events.filter(x=>x.type==='water'&&x.ml==null);return e.length;});
console.log('legacy water events without ml (should count as default cup):', legacy);
console.log('future cell opened sheet?', await page.locator('#sheet').evaluate(e=>e.classList.contains('on')));

console.log('ERRORS:', errors.length ? errors : 'none');
await browser.close();
