import {test,expect} from '@playwright/test';
const step=(page,value)=>expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step',value);
const tick=(page,ms)=>page.clock.runFor(ms);
const data=page=>page.locator('#app').evaluate(a=>({phase:a.dataset.phase,grounded:a.dataset.grounded,position:JSON.parse(a.dataset.position),active:JSON.parse(a.dataset.session).elapsedSeconds}));
async function fly(page,size,camera='chase'){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text().slice(0,300));});await page.setViewportSize(size);await page.clock.install();
  await page.addInitScript(camera=>{if(!/^https?:$/.test(location.protocol))return;localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera}));localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'off',seen:[]}));localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,writable:true,configurable:true});},camera);
  await page.goto('/');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));await tick(page,200);
  await page.locator('#start-flow-start').click();await step(page,'courses');await page.locator('#start-flow-course-cards [data-course-id="sierra4"]').click();await page.locator('#start-flow-course-start').click();await step(page,'pose');await page.locator('#start-flow-hold').click();await step(page,'countdown');
  for(let i=0;i<60&&(await data(page)).phase!=='running';i++)await tick(page,200);expect((await data(page)).phase).toBe('running');return errors;
}
async function crash(page){
  await page.locator('#practice-pitch').evaluate(e=>{e.value='-25';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('#practice-steer').evaluate(e=>{e.value='15';e.dispatchEvent(new Event('input',{bubbles:true}));});
  const count=page.locator('#rejoin-count');for(let i=0;i<150&&!await count.isVisible();i++)await tick(page,100);await expect(count).toContainText('墜落');return count;
}
for(const [size,camera] of [[{width:360,height:640},'cockpit'],[{width:844,height:390},'overlay']])test(`a crash in the valley goes on after a short wait ${size.width}`,async({page})=>{
  const errors=await fly(page,size,camera),count=await crash(page);await page.screenshot({path:`.cache/crash-${size.width}-1.png`});
  await tick(page,1500);await expect(count).toContainText('手前から再開');await page.screenshot({path:`.cache/crash-${size.width}-2.png`});
  const waiting=await data(page);expect(waiting.phase).toBe('running');await page.locator('#practice-neutral').click();await tick(page,800);expect((await data(page)).active).toBeCloseTo(waiting.active,2);
  await tick(page,3000);await expect(count).toBeHidden();const after=await data(page);expect(after.phase).toBe('running');expect(after.position).not.toEqual(waiting.position);await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','play');expect(errors).toEqual([]);
});
test('pausing at the moment of a crash resumes above the valley, not on the ground',async({page})=>{
  const errors=await fly(page,{width:390,height:844});await crash(page);await page.locator('#pause-button').click();await tick(page,200);const paused=await data(page);expect(paused.phase).toBe('paused');expect(paused.grounded).toBe('false');expect(errors).toEqual([]);
});
test('sideways help is chosen in the Sierra settings and kept',async({page})=>{
  await page.setViewportSize({width:360,height:640});await page.goto('/?dev=1');const select=page.locator('#sierra4-lineHelp');await expect(select).toHaveValue('normal');
  await select.evaluate(e=>{e.value='light';e.dispatchEvent(new Event('input',{bubbles:true}));});expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('twist.supersonic-settings.v1')).lineHelp)).toBe('light');
  await page.reload();await expect(select).toHaveValue('light');
});
