import {test,expect} from '@playwright/test';
for(const size of [{width:360,height:640},{width:412,height:915},{width:844,height:390},{width:667,height:375}])test(`the course list scrolls and never covers the buttons ${size.width}x${size.height}`,async({page})=>{
  await page.setViewportSize(size);await page.addInitScript(()=>localStorage.setItem('twist.start-flow.v1',JSON.stringify({tutorialSeen:true,inputMethod:'practice',camera:'chase'})));
  await page.goto('/');await page.locator('#start-flow-start').click();const list=page.locator('#start-flow-course-cards'),box=async selector=>page.locator(selector).boundingBox();
  for(const id of ['stage1','sierra4']){const card=page.locator(`[data-course-id="${id}"]`);await card.click();await expect(card).toHaveAttribute('aria-pressed','true');
    const a=await list.boundingBox(),c=await card.boundingBox(),camera=await box('#start-flow-course-camera'),go=await box('#start-flow-course-start'),info=await box('#start-flow-selected-course');
    expect(c.y).toBeGreaterThanOrEqual(a.y-1);expect(c.y+c.height).toBeLessThanOrEqual(a.y+a.height+1);expect(a.y+a.height).toBeLessThanOrEqual(camera.y+1);expect(camera.y+camera.height).toBeLessThanOrEqual(go.y+1);expect(go.y+go.height).toBeLessThanOrEqual(size.height+1);expect(a.height).toBeGreaterThan(90);
    const best=await box('#start-flow-selected-course-best');expect(best.y+best.height).toBeLessThanOrEqual(info.y+info.height+1);await page.screenshot({path:`.cache/menu-${size.width}-${id}.png`});}
});
