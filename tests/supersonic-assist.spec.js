import {test,expect} from '@playwright/test';
import {waitForCountdownThree} from './helpers/countdown.js';

async function start(page,{saved={},steer=0}={}){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
  await page.addInitScript(saved=>{
    localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'}));
    localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'off',seen:[]}));
    localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));
    if(!localStorage.getItem('twist.supersonic-settings.v1'))localStorage.setItem('twist.supersonic-settings.v1',JSON.stringify(saved));
    Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,writable:true,configurable:true});
  },saved);
  await page.goto('/?dev=1&course=supersonic&camera=chase');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));
  await page.locator('#start-flow-start').click();
  return {errors,async launch(){
    await page.locator('#start-flow-course-start').click();await page.locator('#start-flow-hold').click();
    await waitForCountdownThree(page);await page.clock.runFor(3100);
    await expect(page.locator('#app')).toHaveAttribute('data-phase','running');
    if(steer)await page.locator('#practice-steer').fill(String(steer));
  }};
}
const sonic=page=>page.locator('#app').evaluate(el=>JSON.parse(el.dataset.supersonic));

test('old saved settings fly assisted; misses keep going, cost five seconds, and finish',async({page})=>{
  test.setTimeout(240000);
  const run=await start(page,{saved:{maxG:9,fuelMode:'unlimited'}});
  await expect(page.locator('#start-flow-selected-course-detail')).toContainText('アシスト');
  await run.launch();expect((await sonic(page)).effectiveSettings.controlMode).toBe('assist');
  await page.locator('#practice-steer').fill('12');await page.clock.runFor(2500);await page.locator('#practice-steer').fill('0');
  let seen='';
  for(let i=0;i<400&&!(await sonic(page)).complete;i++){await page.clock.runFor(500);if(!seen&&(await sonic(page)).missedGates){seen=await page.locator('#toast').textContent();await page.screenshot({path:'test-results/assist-miss.png'});}}
  const state=await sonic(page);expect(state.complete).toBe(true);expect(state.missedGates).toBe(6);expect(seen).toContain('MISS +5s');
  await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result');
  await expect(page.locator('#start-flow-result-description')).toContainText('MISS 6回で、タイムに30秒');
  const time=await page.locator('#app').evaluate(el=>JSON.parse(el.dataset.courseTime));expect(time.seconds).toBeGreaterThan(state.simulationSeconds+29.5);
  await page.screenshot({path:'test-results/assist-result.png'});expect(run.errors).toEqual([]);
});
test('expert can be chosen on the settings screen and applies to the next flight',async({page})=>{
  test.setTimeout(120000);
  const run=await start(page);await page.locator('#start-flow-course-settings').click();
  await page.locator('#supersonic-controlMode').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/assist-settings.png'});
  await page.locator('#supersonic-controlMode').selectOption('expert');await page.locator('#start-flow-settings-close').click();
  await expect(page.locator('#start-flow-selected-course-detail')).toContainText('上級');
  await run.launch();const state=await sonic(page);expect(state.effectiveSettings.controlMode).toBe('expert');expect(state.penaltySeconds).toBeUndefined();expect(run.errors).toEqual([]);
});
