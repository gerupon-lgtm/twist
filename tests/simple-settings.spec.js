import {test,expect} from '@playwright/test';
const boot=async(page,{size={width:390,height:844},query='',saved={}}={})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);
  await page.addInitScript(saved=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');for(const [key,value] of Object.entries({'twist.start-flow.v1':{tutorialSeen:true,inputMethod:'practice',camera:'chase'},'twist.briefing.v1':{version:1,mode:'off',seen:[]},...saved}))localStorage.setItem(key,JSON.stringify(value));},saved);
  await page.goto('/'+query);await page.locator('#start-flow-title-settings').click();await expect(page.locator('#start-flow-panel')).toHaveAttribute('data-step','settings');return errors;
};
const pick=(page,key,value)=>page.locator(`[data-simple-setting=${key}] [data-value=${value}]`),chosen=async(page,key,value)=>expect(pick(page,key,value)).toHaveAttribute('aria-pressed','true');
for(const size of [{width:360,height:640},{width:390,height:844},{width:412,height:915},{width:844,height:390},{width:667,height:375}])test(`the settings read and press well at ${size.width}x${size.height}`,async({page})=>{
  const errors=await boot(page,{size});await expect(page.locator('#start-flow-simple-settings')).toBeVisible();
  for(const id of ['flight-adjustments','start-flow-input-method','setting-hudLayout','music-preview-track','feedback-volume','start-flow-record-details'])await expect(page.locator('#'+id)).toBeHidden();
  await page.screenshot({path:`.cache/simple-${size.width}.png`});
  const bad=await page.evaluate(()=>[...document.querySelectorAll('#start-flow-simple-settings button')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.height<44||r.left<0||r.right>innerWidth+1||e.scrollWidth>e.clientWidth+1;}).map(e=>e.textContent));expect(bad).toEqual([]);
  await page.locator('#simple-settings-reset').scrollIntoViewIfNeeded();await page.screenshot({path:`.cache/simple-${size.width}-end.png`});expect(errors).toEqual([]);
});
test('choices are kept, and the resets need two presses',async({page})=>{
  const errors=await boot(page,{saved:{'twist.flight-settings.v1':{maxTilt:12},'twist.supersonic-settings.v1':{maxG:6,controlMode:'assist',lineHelp:'light'},'twist.steering.v1':{version:1,mode:'tilt'}}});
  await chosen(page,'lineHelp','light');
  for(const [key,value] of [['steering','twist'],['sensitivity','agile'],['controlMode','expert'],['map','first'],['input','sensor']]){await pick(page,key,value).click();await chosen(page,key,value);}
  await expect(page.locator('[data-simple-setting=lineHelp]')).toBeHidden();
  for(const key of ['bgm','ghost']){await page.locator('#simple-'+key).click();await expect(page.locator('#simple-'+key)).toHaveAttribute('aria-checked','false');}
  await page.locator('#start-flow-settings-close').click();await page.reload();await page.locator('#start-flow-title-settings').click();
  for(const [key,value] of [['steering','twist'],['sensitivity','agile'],['controlMode','expert'],['map','first'],['input','sensor']])await chosen(page,key,value);
  await expect(page.locator('#simple-bgm')).toHaveAttribute('aria-checked','false');await expect(page.locator('#simple-effects')).toHaveAttribute('aria-checked','true');await expect(page.locator('#simple-ghost')).toHaveAttribute('aria-checked','false');
  const kept=()=>page.evaluate(()=>({tilt:JSON.parse(localStorage.getItem('twist.flight-settings.v1')).maxTilt,g:JSON.parse(localStorage.getItem('twist.supersonic-settings.v1')).maxG}));expect(await kept()).toEqual({tilt:12,g:6});
  const reset=page.locator('#simple-settings-reset');await reset.click();await chosen(page,'steering','twist');await reset.click();
  for(const [key,value] of [['steering','wrist'],['sensitivity','normal'],['controlMode','assist'],['lineHelp','normal'],['map','every'],['input','sensor']])await chosen(page,key,value);
  await expect(page.locator('#simple-bgm')).toHaveAttribute('aria-checked','true');expect(await kept()).toEqual({tilt:12,g:6});expect(errors).toEqual([]);
});
test('the development screen keeps its own adjustments',async({page})=>{
  await boot(page,{query:'?dev=1',saved:{'twist.flight-settings.v1':{maxTilt:12}}});await expect(page.locator('#start-flow-simple-settings')).toHaveCount(0);await expect(page.locator('#setting-maxTilt')).toHaveValue('12');
  await page.getByText('③ 音と振動',{exact:true}).click();await expect(page.locator('#music-preview-track')).toBeVisible();
});
test('settings changed during a pause: the feel at once, the way of flying from the next flight',async({page})=>{
  const errors=await boot(page);await page.locator('#start-flow-settings-close').click();await page.locator('#start-flow-start').click();await page.locator('#start-flow-course-start').click();await page.locator('#start-flow-hold').click();
  await expect(page.locator('#app')).toHaveAttribute('data-phase','running',{timeout:60000});await page.locator('#pause-button').click();await page.locator('#start-flow-pause-settings').click();
  await expect(page.locator('#simple-settings-later')).toBeVisible();await pick(page,'sensitivity','calm').click();await pick(page,'controlMode','expert').click();
  const sonic=JSON.parse(await page.locator('#app').getAttribute('data-supersonic-panel'));expect(sonic.effectiveSettings.controlMode).toBe('assist');expect(sonic.settings.controlMode).toBe('expert');
  await expect(page.locator('#setting-maxSteerTilt')).toHaveValue('25');await page.locator('#start-flow-settings-close').click();await expect(page.locator('#start-flow-resume')).toBeVisible();expect(errors).toEqual([]);
});
