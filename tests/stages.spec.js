import {test,expect} from '@playwright/test';
const tick=(page,ms)=>page.clock.runFor(ms),step=(page,value)=>expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step',value);
for(const [id,size,camera] of [['stage1',{width:412,height:915},'chase'],['stage5',{width:360,height:640},'cockpit'],['stage2',{width:844,height:390},'overlay']])test(`${id} can be chosen and flown ${size.width}`,async({page})=>{
  test.setTimeout(150000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text().slice(0,300));});
  await page.setViewportSize(size);await page.clock.install();
  await page.addInitScript(camera=>{localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera}));localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'off',seen:[]}));localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,writable:true,configurable:true});},camera);
  await page.goto('/');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));await tick(page,200);
  await page.locator('#start-flow-start').click();await step(page,'courses');const card=page.locator(`#start-flow-course-cards [data-course-id="${id}"]`);await card.click();await expect(card).toHaveAttribute('aria-pressed','true');await expect(page.locator('#start-flow-selected-course-detail')).toContainText('出口');
  await page.screenshot({path:`.cache/${id}-select.png`});
  await page.locator('#start-flow-course-start').click();await step(page,'pose');await page.locator('#start-flow-hold').click();await step(page,'countdown');
  const phase=()=>page.locator('#app').getAttribute('data-phase');for(let i=0;i<60&&await phase()!=='running';i++)await tick(page,200);expect(await phase()).toBe('running');
  for(let i=0;i<12;i++)await tick(page,1000);await page.screenshot({path:`.cache/${id}-fly.png`});
  expect(await phase()).toBe('running');expect(await page.locator('#app').getAttribute('data-grounded')).toBe('false');expect(errors).toEqual([]);
});
