import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
const tone=(hz,seconds)=>execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i',`sine=frequency=${hz}:duration=${seconds}`,'-b:a','64k','-f','mp3','-']);
const files={'bgm1.mp3':tone(330,2),'bgm2.mp3':tone(440,2),'start1.mp3':tone(660,1.5),'over1.mp3':tone(220,1.5),'clear1.mp3':tone(880,1.5)};
const list={tracks:{bgm1:{kind:'flight',title:'bgm1',file:'bgm1.mp3',loopFrames:88200},bgm2:{kind:'flight',title:'bgm2',file:'bgm2.mp3',loopFrames:88200},start1:{kind:'start',title:'start1',file:'start1.mp3'},over1:{kind:'gameover',title:'over1',file:'over1.mp3'},clear1:{kind:'clear',title:'clear1',file:'clear1.mp3'}},
  default:{flight:['bgm1','bgm2'],start:['start1'],gameover:['over1'],clear:['clear1']},courses:{stage2:{flight:'bgm2'}}};
const songs=page=>page.locator('#feedback-diagnostics').getAttribute('data-songs').then(JSON.parse),playing=(page,title,timeout=20000)=>expect.poll(async()=>(await songs(page)).title,{timeout,intervals:[100]}).toBe(title);
const running=page=>expect(page.locator('#app')).toHaveAttribute('data-phase','running',{timeout:60000});
async function fly(page,{course='stage1',missing=[]}={}){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:390,height:844});
  await page.route('**/songs/*',route=>{const name=new URL(route.request().url()).pathname.split('/').at(-1);return name==='songs.json'?route.fulfill({json:list}):missing.includes(name)?route.fulfill({status:404}):route.fulfill({contentType:'audio/mpeg',body:files[name]});});
  await page.addInitScript(()=>{for(const [key,value] of Object.entries({'twist.start-flow.v1':{tutorialSeen:true,inputMethod:'practice',camera:'chase'},'twist.briefing.v1':{version:1,mode:'off',seen:[]}}))localStorage.setItem(key,JSON.stringify(value));});
  await page.goto('/?course='+course);await page.locator('#start-flow-start').click();await expect(page.locator('#start-flow-selected-course')).toHaveAttribute('data-selected-course-id',course);await page.locator('#start-flow-course-start').click();await page.locator('#start-flow-hold').click();
  await running(page);return errors;
}
test('the jingle sounds at GO, half a second of rest, then one looping song; a pause keeps its place',async({page})=>{
  const errors=await fly(page);await playing(page,'start1');await playing(page,'bgm1');
  const {timing}=await songs(page);expect(Math.abs(timing.songAt-timing.go-timing.jingleSeconds-.5)).toBeLessThan(.001);expect(timing.late).toBe(0);
  await expect.poll(async()=>(await songs(page)).position,{timeout:15000}).toBeGreaterThan(6);expect((await songs(page)).voices).toBe(1);
  await page.locator('#pause-button').click();await expect.poll(async()=>(await songs(page)).playing).toBe(false);await expect.poll(async()=>(await songs(page)).voices).toBe(0);
  await page.locator('#start-flow-resume').click();await running(page);await playing(page,'bgm1');expect((await songs(page)).timing.jingleSeconds).toBe(0);expect(errors).toEqual([]);
});
test('a course plays its own song; leaving the page for another app silences it',async({page})=>{
  const errors=await fly(page,{course:'stage2'});await playing(page,'bgm2');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  await expect.poll(async()=>(await songs(page)).voices).toBe(0);expect(errors).toEqual([]);
});
test('a crash that ends the flight plays the game-over jingle once; flying again leaves nothing behind',async({page})=>{
  test.setTimeout(120000);const errors=await fly(page,{course:'sierra-valley'});await playing(page,'start1');
  await page.locator('#throttle-input').evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#practice-pitch').evaluate(e=>{e.value='-30';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result',{timeout:90000});await playing(page,'over1',5000);expect((await songs(page)).voices).toBe(1);
  await page.locator('#start-flow-retry').click();await expect.poll(async()=>(await songs(page)).current).not.toBe('gameover');await page.locator('#start-flow-hold').click();
  await running(page);await playing(page,'start1');expect((await songs(page)).voices).toBe(1);
  for(let i=0;i<3;i++){await page.locator('#pause-button').click();await page.locator('#start-flow-resume').click();await running(page);}
  await expect.poll(async()=>(await songs(page)).voices).toBe(1);await playing(page,'bgm2');expect(errors).toEqual([]);
});
test('a song that cannot be fetched stays silent and the flight goes on',async({page})=>{
  const errors=await fly(page,{missing:['bgm1.mp3','start1.mp3']});await page.waitForTimeout(3500);const state=await songs(page);
  expect(state.playing).toBe(false);expect(state.failures).toContain('bgm1');expect(await page.locator('#feedback-diagnostics').getAttribute('data-audio').then(text=>JSON.parse(text).musicActive)).toBe(false);await running(page);expect(errors).toEqual([]);
});
