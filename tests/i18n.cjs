/* Run with GAME_URL=http://127.0.0.1:3004/repo/ CHROMIUM_PATH=/usr/bin/chromium node tests/i18n.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const URL = process.env.GAME_URL || 'http://127.0.0.1:3000/';
const launch = {args:['--no-sandbox']};
if (process.env.CHROMIUM_PATH) launch.executablePath=process.env.CHROMIUM_PATH;
async function question(p) { await p.waitForFunction(()=>window.flagGameReady && game.phase==='question'); }
async function language(p, code, scope='#quiz') { await p.locator(`${scope} [data-language="${code}"]`).click(); }
async function state(p) { return p.evaluate(()=>JSON.stringify({order:game.order,index:game.index,question:game.question,score:game.score,streak:game.streak,lives:game.lives,answered:game.answered,token:game.token,deadline:game.deadline,timeLeftMs:game.timeLeftMs,swapUsed:game.swapUsed,phase:game.phase,mode:game.mode,seed:game.seed})); }
(async()=>{
const browser=await chromium.launch(launch);
for (const [locale,expected] of [['pl-PL','en'],['en-US','en'],['de-DE','en']]) {
 const c=await browser.newContext({locale});const p=await c.newPage();await p.goto(URL);await p.waitForFunction(()=>window.flagGameReady);
 assert.equal(await p.locator('html').getAttribute('lang'),expected);
 const brand=await p.locator('#brandIcon').evaluate(img=>({src:img.src,loaded:img.complete&&img.naturalWidth>0}));assert(brand.loaded);assert.equal(brand.src,await p.evaluate(()=>assets.appIcon));
 await p.locator('#home [data-language="'+(expected==='pl'?'en':'pl')+'"]').click();assert.equal(await p.locator('#brandIcon').getAttribute('src'),brand.src);assert(await p.locator('#brandHero').isVisible());await p.locator('#home [data-language="'+expected+'"]').click();
 assert.equal(await p.locator('#startLabel').innerText(),expected==='pl'?'Rozpocznij grę':'Start game');await c.close();
}
const c=await browser.newContext({locale:'en-GB',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await c.addInitScript(()=>{
 localStorage.setItem('flag-best','123');localStorage.setItem('flag-board',JSON.stringify([{id:'legacy',nick:'Ala',score:123}]));localStorage.setItem('flag-sound','false');localStorage.setItem('flag-motion','false');
});
const p=await c.newPage();const errors=[];const bad=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url()])});
await p.goto(URL);await p.waitForFunction(()=>window.flagGameReady);
assert.equal(await p.title(),'Guess the Flag — World Quiz');
const coverage=await p.evaluate(()=>{
 const pl=Object.keys(FlagI18n.dictionaries.pl).sort(),en=Object.keys(FlagI18n.dictionaries.en).sort();
 const missing=[...document.querySelectorAll('[data-i18n],[data-i18n-aria-label],[data-i18n-alt],[data-i18n-placeholder]')].flatMap(e=>['data-i18n','data-i18n-aria-label','data-i18n-alt','data-i18n-placeholder'].map(a=>e.getAttribute(a)).filter(Boolean)).filter(k=>!FlagI18n.dictionaries.en[k]||!FlagI18n.dictionaries.pl[k]);
 return {same:JSON.stringify(pl)===JSON.stringify(en),missing,count:COUNTRY_CODES.length,plNames:COUNTRY_CODES.every(c=>!!FlagI18n.countryNames.pl[c]),enNames:COUNTRY_CODES.every(c=>!!FlagI18n.countryNames.en[c])};
});assert.deepEqual(coverage,{same:true,missing:[],count:195,plNames:true,enNames:true});
await p.locator('#home [data-language="pl"]').click();
assert.equal(await p.evaluate(()=>{const old=TRANSLATIONS.pl.question;delete TRANSLATIONS.pl.question;const value=FlagI18n.t('question');TRANSLATIONS.pl.question=old;return value}),'Which country is this?');
const forms=await p.evaluate(()=>[0,1,2,5,12,21,22,112].map(n=>FlagI18n.points(n)));
assert.deepEqual(forms,['0 punktów','1 punkt','2 punkty','5 punktów','12 punktów','21 punktów','22 punkty','112 punktów']);
await p.reload();await p.waitForFunction(()=>window.flagGameReady);assert.equal(await p.locator('html').getAttribute('lang'),'pl');assert.equal(await p.evaluate(()=>bestScore()),123);assert.equal(await p.evaluate(()=>preferences.sound),false);assert.equal(await p.evaluate(()=>boardRows()[0].nick),'Ala');
await p.clock.install({time:new Date('2026-12-01T12:00:00Z')});await p.clock.pauseAt(new Date('2026-12-01T12:00:00Z'));
await p.click('#start');await question(p);await p.evaluate(()=>{pauseTimer();game.order[0]='JP';renderQuestion()});await question(p);await p.clock.fastForward(2700);
const before=await state(p);const image=await p.locator('#flag').getAttribute('src');await language(p,'en');assert.equal(await state(p),before);assert.equal(await p.locator('#flag').getAttribute('src'),image);assert.equal(await p.locator('#questionHeading').innerText(),'Which country is this?');
assert.equal(await p.locator('.choice img').count(),0);assert(await p.locator('.choice-label').allTextContents().then(x=>x.includes('Japan')));
await language(p,'pl');assert.equal(await state(p),before);assert(await p.locator('.choice-label').allTextContents().then(x=>x.includes('Japonia')));
await p.evaluate(()=>{const i=game.question.options.indexOf(game.question.code);answer(i);answer(i)});assert.equal(await p.locator('#score').innerText(),'3');const feedback=await state(p);await language(p,'en','#answerDialog');assert.equal(await state(p),feedback);assert.equal(await p.locator('#answerTitle').innerText(),'Good answer!');assert.equal(await p.locator('#answerPoints').innerText(),'+3 points');assert.equal(await p.locator('#answerDetail').innerText(),'Japan');await language(p,'pl','#answerDialog');assert.equal(await p.locator('#answerPoints').innerText(),'+3 punkty');assert.equal(await state(p),feedback);await p.click('#continue');await question(p);
await p.clock.fastForward(2000);await p.click('#reset');const confirmation=await state(p);await language(p,'en','#confirmDialog');assert.equal(await state(p),confirmation);assert.equal(await p.locator('#confirmTitle').innerText(),'Start again?');await p.clock.fastForward(30000);assert.equal(await state(p),confirmation);await p.click('#confirmCancel');await p.clock.fastForward(1000);assert.equal(await p.locator('#timer').innerText(),'17');
await p.click('#swap');await question(p);assert(await p.locator('#swap').isDisabled());const swapped=await state(p);await language(p,'pl');assert.equal(await state(p),swapped);assert(await p.locator('#swap').isDisabled());
// Timeout, then use the remaining lives to reach a translated, single-record summary.
await language(p,'en');await p.clock.fastForward(21000);assert.equal(await p.locator('#answerTitle').innerText(),'Time’s up!');assert.equal(await p.locator('#lives').innerText(),'2');await p.click('#continue');await question(p);
for(let i=0;i<2;i++){await p.evaluate(()=>answer(game.question.options.findIndex(c=>c!==game.question.code)));await p.click('#continue');if(i===0)await question(p)}
assert(await p.locator('#summary').isVisible());assert.equal(await p.locator('#finalScore').innerText(),'3');const rowsBefore=await p.evaluate(()=>boardRows().length);await language(p,'pl','#summary');assert.equal(await p.locator('#summaryTitle').innerText(),'Koniec gry');await language(p,'en','#summary');assert.equal(await p.evaluate(()=>boardRows().length),rowsBefore);await p.fill('#playerName','<img onerror=alert(1)>');await p.click('#saveName');await p.click('#saveName');assert.equal(await p.evaluate(()=>boardRows().length),rowsBefore);
const labels=await p.evaluate(()=>{const lines=[];const original=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text){lines.push(text)};shareCanvas();CanvasRenderingContext2D.prototype.fillText=original;return lines});assert(labels.includes('Guess the Flag'));assert(labels.includes('points'));assert(!labels.includes('punktów'));
await p.click('#summary [data-screen="home"]');await p.click('#home [data-screen="stats"]');assert.equal(await p.locator('#leaderboard img').count(),0);await language(p,'pl','#stats');assert.equal(await p.locator('#statsTitle').innerText(),'Statystyki');await p.click('#stats [data-screen="home"]');
// Daily seed, country order and stored streak do not depend on the language.
await p.click('#daily');await question(p);const daily=await state(p);await language(p,'en');assert.equal(await state(p),daily);await p.click('#leave');await p.click('#confirmAccept');await p.click('#daily');await question(p);const dailyEnglish=await p.evaluate(()=>JSON.stringify({order:game.order,question:game.question,seed:game.seed}));const dailyPolish=JSON.parse(daily);assert.equal(dailyEnglish,JSON.stringify({order:dailyPolish.order,question:dailyPolish.question,seed:dailyPolish.seed}));
for(let i=0;i<3;i++){await p.evaluate(()=>answer(game.question.options.findIndex(c=>c!==game.question.code)));await p.click('#continue');if(i<2)await question(p)}
assert.match(await p.locator('#summaryReason').innerText(),/Daily challenge complete/);await language(p,'pl','#summary');assert.match(await p.locator('#summaryReason').innerText(),/Dzienne wyzwanie/);
await p.click('#summary [data-screen="home"]');await p.click('#home [data-screen="settings"]');await p.selectOption('#languageSelect','en');assert.equal(await p.evaluate(()=>FlagI18n.language),'en');assert.equal(await p.locator('#settingsTitle').innerText(),'Settings');
// Layout checks preserve access to controls at narrow widths, in both languages.
for(const size of [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){await p.setViewportSize(size);for(const lang of ['pl','en']){await p.evaluate(l=>FlagI18n.setLanguage(l),lang);for(const screen of ['home','quiz','stats','settings','summary']){await p.evaluate(s=>showScreen(s,false),screen);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${size.width} ${lang} ${screen}`);const clipped=await p.evaluate(()=>[...document.querySelectorAll('.screen:not([hidden]) button,.screen:not([hidden]) select')].some(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5}));assert(!clipped,`${size.width} ${lang} ${screen} clipped`);}}}
await p.setViewportSize({width:320,height:640});await p.evaluate(()=>{showScreen('quiz',false);FlagI18n.setLanguage('en')});await p.addStyleTag({content:'.choice{font-size:30px}.button{font-size:28px}.answer-detail{font-size:24px}'});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
// Both dictionaries and all 195 actual flags remain available after an offline reload.
await p.evaluate(()=>showScreen('home'));await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await c.setOffline(true);await p.reload();await p.waitForFunction(()=>window.flagGameReady);for(const lang of ['pl','en']){await p.evaluate(l=>FlagI18n.setLanguage(l),lang);await p.click('#start');await question(p);assert(await p.locator('#flag').evaluate(i=>i.complete&&i.naturalWidth>0));assert.equal(await p.locator('.choice img').count(),0);await p.evaluate(()=>{game.token++;game.phase='idle';showScreen('home')})}
const badFlags=await p.evaluate(async()=>{const bad=[];for(const [code,src]of Object.entries(assets.flags)){const i=new Image();i.src=src;try{await i.decode()}catch{bad.push(code)}}return bad});assert.deepEqual(badFlags,[]);await c.setOffline(false);
assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await c.close();
console.log('PASS: English default across system locales, persistence/migration, dictionaries/195 names, Polish plurals, live question/feedback/confirm switching with exact state preservation, scoring/lives/timeout/swap, daily challenge, ranking, share labels, layouts/large text and both languages offline');
const blocked=await browser.newContext({locale:'en-US'});await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Blocked')}}));const q=await blocked.newPage();await q.goto(URL);await q.waitForFunction(()=>window.flagGameReady);await q.locator('#home [data-language="pl"]').click();await q.click('#start');await question(q);assert.equal(await q.locator('html').getAttribute('lang'),'pl');await blocked.close();await browser.close();console.log('PASS: language switching and play with localStorage blocked');
})().catch(error=>{console.error(error);process.exit(1)});
