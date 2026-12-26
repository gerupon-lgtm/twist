import {test,expect} from '@playwright/test';
import {waitForCountdownThree} from './helpers/countdown.js';
import {SONIC_WAVE_COURSE as course} from '../src/courses/sonic-wave.js';

test('the best flight returns as a ghost, reports gate gaps, and is kept when the next flight is slower',async({page})=>{
  test.setTimeout(900000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
  await page.addInitScript(()=>{
    localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'}));localStorage.setItem('twist.briefing.v1',JSON.stringify({version:1,mode:'off',seen:[]}));
    localStorage.setItem('twist.feedback-settings.v1',JSON.stringify({sound:false,bgm:false,vibration:false}));Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
  });
  await page.goto('/?course=sonic-wave&camera=chase');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));await page.locator('#start-flow-start').click();await page.locator('#start-flow-course-start').click();
  const read=()=>page.locator('#app').evaluate(el=>{const s=JSON.parse(el.dataset.supersonic);return {sonic:s,position:JSON.parse(el.dataset.position),ghost:s.renderDiagnostics?.ghost??null};});
  async function fly(delaySeconds,shots){
    await page.locator('#start-flow-hold').click();await waitForCountdownThree(page);await page.clock.runFor(3100);await expect(page.locator('#app')).toHaveAttribute('data-phase','running');
    if(delaySeconds)await page.clock.runFor(delaySeconds*1000);await page.locator('#throttle-input').press('End');let previous=(await read()).position,state,seen=0;const notices=[],ghosts=[];
    for(let i=0;i<600;i++){
      await page.clock.runFor(200);state=await read();if(state.ghost)ghosts.push(state.ghost);
      if(state.sonic.activeGateIndex>seen){seen=state.sonic.activeGateIndex;if(!state.sonic.complete)notices.push(await page.locator('#toast').textContent());if(shots&&[1,3,5].includes(seen)){await page.clock.runFor(200);await page.screenshot({path:`test-results/ghost-${seen}.png`});}}
      if(state.sonic.complete)break;
      const p=state.position,gate=course.gates[state.sonic.activeGateIndex].center,heading=Math.atan2(p.x-previous.x,previous.z-p.z),error=(Math.atan2(gate.x-p.x,p.z-gate.z)-heading)*180/Math.PI;previous=p;
      const tilt=Math.abs(error)<.3?0:Math.max(-15,Math.min(15,Math.sign(error)*3+error*1.5));
      await page.locator('#practice-steer').evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},Math.round(tilt));
    }
    expect(state.sonic.complete).toBe(true);await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','result');return {notices,ghosts,text:await page.locator('#start-flow-result-description').textContent()};
  }
  const first=await fly(0,false);expect(first.ghosts).toEqual([]);expect(first.notices.join()).not.toContain('GHOST');expect(first.text).not.toContain('ゴースト');
  const saved=await page.evaluate(()=>localStorage.getItem('twist.ghosts.v1'));expect(saved).toBeTruthy();
  await page.locator('#start-flow-retry').click();
  const second=await fly(4,true);
  expect(second.ghosts.some(g=>g.distance>300&&g.opacity>.5)).toBe(true);expect(second.notices).toHaveLength(7);for(const text of second.notices)expect(text).toMatch(/GHOST \+\d+\.\ds/);
  expect(second.text).toMatch(/ゴーストまであと\d+\.\d秒。/);expect(await page.evaluate(()=>localStorage.getItem('twist.ghosts.v1'))).toBe(saved);
  await page.screenshot({path:'test-results/ghost-result.png'});expect(errors).toEqual([]);
});
