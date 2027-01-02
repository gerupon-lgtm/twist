import {test,expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
const tone=(hz,seconds)=>execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i',`sine=frequency=${hz}:duration=${seconds}`,'-b:a','64k','-f','mp3','-']);
const files={'bgm1.mp3':tone(330,4),'bgm2.mp3':tone(440,60),'start1.mp3':tone(660,1.5),'over1.mp3':tone(220,1.5),'clear1.mp3':tone(880,1.5)};
const list={flight:[{file:'bgm1.mp3'},{file:'bgm2.mp3'}],start:[{file:'start1.mp3'}],gameover:[{file:'over1.mp3'}],clear:[{file:'clear1.mp3'}]};
const songs=page=>page.locator('#feedback-diagnostics').getAttribute('data-songs').then(JSON.parse),playing=(page,title,timeout=20000)=>expect.poll(async()=>(await songs(page)).title,{timeout,intervals:[100]}).toBe(title);
async function fly(page,{course='stage1'}={}){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:390,height:844});
  await page.route('**/songs/*',route=>{const name=new URL(route.request().url()).pathname.split('/').at(-1);return name==='songs.json'?route.fulfill({json:list}):route.fulfill({contentType:'audio/mpeg',body:files[name]});});
  await page.addInitScript(()=>{for(const [key,value] of Object.entries({'twist.start-flow.v1':{tutorialSeen:true,inputMethod:'practice',camera:'chase'},'twist.briefing.v1':{version:1,mode:'off',seen:[]}}))localStorage.setItem(key,JSON.stringify(value));});
  await page.goto('/?course='+course);await page.locator('#start-flow-start').click();await expect(page.locator('#start-flow-selected-course')).toHaveAttribute('data-selected-course-id',course);await page.locator('#start-flow-course-start').click();await page.locator('#start-flow-hold').click();
  await expect(page.locator('#app')).toHaveAttribute('data-phase','running',{timeout:60000});return errors;
}
const tune=page=>page.locator('#feedback-diagnostics').getAttribute('data-music').then(JSON.parse);
test('start jingle, then flying songs; a pause keeps the place without another jingle',async({page})=>{
  const errors=await fly(page);await playing(page,'start1');expect((await tune(page)).playing).toBe(false);await playing(page,'bgm1');await playing(page,'bgm2');
  await expect.poll(async()=>(await songs(page)).position).toBeGreaterThan(1.5);await page.locator('#pause-button').click();await expect.poll(async()=>(await songs(page)).playing).toBe(false);
  await page.locator('#start-flow-resume').click();await expect(page.locator('#app')).toHaveAttribute('data-phase','running',{timeout:60000});await playing(page,'bgm2');expect((await songs(page)).position).toBeGreaterThan(1.4);expect(errors).toEqual([]);
});
test('a crash that ends the flight plays the game-over song on the result screen',async({page})=>{
  test.setTimeout(120000);const errors=await fly(page,{course:'easy'});await playing(page,'start1');
  await page.locator('#throttle-input').evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#practice-pitch').evaluate(e=>{e.value='-30';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result',{timeout:90000});await playing(page,'over1',5000);await expect.poll(async()=>(await songs(page)).playing,{timeout:8000}).toBe(false);expect(errors).toEqual([]);
});
