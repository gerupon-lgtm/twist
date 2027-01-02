import {test,expect} from '@playwright/test';
// Best keys are made inside the browser: Node's sine and cosine differ from Chrome's in the last digit, which changes the key.
const setup=async(page,cleared=[],course=null)=>{
  await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'})));
  if(!cleared.length)return;
  await page.goto('/');await page.evaluate(async({cleared,course})=>{
    const [{createSupersonicProfile},{supersonicBestKey},{getCourse}]=await Promise.all(['supersonic/profile.js','supersonic/records.js','course-catalog.js'].map(name=>import('/src/'+name)));
    const records=Object.fromEntries(cleared.map(([id,settings])=>{const c=getCourse(id);return [supersonicBestKey(createSupersonicProfile(settings,c),c),{seconds:70,completedAt:'2027-01-01T00:00:00Z'}];}));
    localStorage.setItem('twist.supersonic-bests.v1',JSON.stringify({version:1,records}));localStorage.setItem('twist.course.v1',course);
  },{cleared,course});
};
const enter=page=>page.locator('#start-flow-start').click(),selected=page=>page.locator('#start-flow-selected-course');
const states=page=>page.locator('.flow-route-stop').evaluateAll(list=>list.map(e=>e.dataset.state));
test('steps flown with any handling are green and the first unflown one is recommended',async({page})=>{
  await setup(page,[['stage1',{controlMode:'expert'}],['stage2',{controlMode:'assist',lineHelp:'light'}],['sierra4',{controlMode:'assist',lineHelp:'off'}]],'sierra10');
  await page.goto('/');await expect(page.locator('#start-flow-start-next')).toHaveText('NEXT >> 3 音速の右から左へ');await expect.poll(()=>page.locator('.flow-title-mountains').evaluate(e=>e.complete&&e.naturalWidth)).toBe(1800);await enter(page);expect(await states(page)).toEqual(['cleared','cleared','next','ahead','ahead','cleared']);await expect(selected(page)).toHaveAttribute('data-selected-course-id','stage3');await page.screenshot({path:'.cache/route-progress.png'});
  // Choosing freely is kept while on the screen, and nothing is locked.
  await page.locator('[data-course-id=stage5]').click();await expect(selected(page)).toHaveAttribute('data-selected-course-id','stage5');
  await page.locator('#start-flow-course-settings').click();await page.locator('#start-flow-settings-close').click();await expect(selected(page)).toHaveAttribute('data-selected-course-id','stage5');
});
test('a shared course link keeps its course, opened among the other courses',async({page})=>{
  await setup(page);await page.goto('/?course=sierra10');await enter(page);await expect(selected(page)).toHaveAttribute('data-selected-course-id','sierra10');await expect(page.locator('#start-flow-course-others')).toBeVisible();await expect(page.locator('[data-course-id=sierra10]')).toHaveAttribute('aria-pressed','true');
});
test('when the whole route is flown the last choice stays',async({page})=>{
  await setup(page,['stage1','stage2','stage3','stage4','stage5','sierra4'].map(id=>[id,{controlMode:'assist'}]),'stage4');await page.goto('/');await enter(page);expect(await states(page)).toEqual(Array(6).fill('cleared'));await expect(selected(page)).toHaveAttribute('data-selected-course-id','stage4');
});
