import {useLegacyCourse} from './helpers/legacy-course.js';
import {test,expect} from './helpers/legacy-ui.js';
const music=page=>page.locator('#feedback-diagnostics').getAttribute('data-music').then(JSON.parse);
const preview=page=>page.locator('.music-preview-controls').getAttribute('data-music').then(JSON.parse);
const slider=(page,id,value)=>page.locator('#'+id).evaluate((e,v)=>{e.value=String(v);e.dispatchEvent(new Event('input',{bubbles:true}));},value);
// Playlist regressions explicitly choose their baseline; the app default is Ignition Sky.
const useAdoptedPlaylist=page=>page.addInitScript(()=>{
 const key='twist.feedback-settings.v1';
 if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({musicSet:'current'}));
});
test('fine flight, collection and stall issue distinct rhythms, and classic can be selected and saved',async({page})=>{
 await page.addInitScript(()=>{
  window.vibrations=[];Object.defineProperty(navigator,'vibrate',{value:p=>{window.vibrations.push(p);return true;},configurable:true});
 });
 await page.clock.install({time:new Date('2026-11-07T12:00:00Z')});await page.goto('/?mode=flight&pitch=rate');await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));await page.locator('#practice-button').click();await page.clock.runFor(100);
 expect((await page.evaluate(()=>window.vibrations)).some(p=>JSON.stringify(p)==='[11,49,11,49,11,49,11,49]')).toBe(true);
 await page.clock.runFor(4400);expect((await page.evaluate(()=>window.vibrations)).some(p=>JSON.stringify(p)==='[30,80,70]')).toBe(true);
 await slider(page,'practice-pitch',25);await page.clock.runFor(3000);
 expect((await page.evaluate(()=>window.vibrations)).some(p=>Array.isArray(p)&&p.length===6&&p[0]>=135&&p[2]>=90&&p[4]>=195)).toBe(true);
 await page.locator('#pause-button').click();await page.locator('#flight-adjustments > summary').click();await page.locator('#feedback-flightVibration').selectOption('classic');
 await page.reload();await page.locator('#practice-button').click();await page.clock.runFor(100);expect((await page.evaluate(()=>window.vibrations)).some(p=>JSON.stringify(p)==='[3,397]')).toBe(true);
 await page.locator('#pause-button').click();await page.locator('#flight-adjustments > summary').click();await expect(page.locator('#feedback-flightVibration')).toHaveValue('classic');
});

useLegacyCourse(test);
