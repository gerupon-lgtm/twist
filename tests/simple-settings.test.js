import test from 'node:test';import assert from 'node:assert/strict';
import {loadSimpleSettings,saveSimpleSettings,simpleFlightSettings,simpleFeedbackSettings,DEFAULT_SIMPLE_SETTINGS} from '../src/simple-settings.js';
import {DEFAULT_FLIGHT_SETTINGS} from '../src/flight-settings.js';
const store=(values={})=>({values,getItem:key=>values[key]??null,setItem(key,value){values[key]=value;}});
test('standard choices fly with the standard values',()=>{
  assert.deepEqual(loadSimpleSettings(store()),DEFAULT_SIMPLE_SETTINGS);assert.deepEqual(simpleFlightSettings(DEFAULT_SIMPLE_SETTINGS),DEFAULT_FLIGHT_SETTINGS);
});
test('each feel changes every way of steering and nothing else',()=>{
  for(const [sensitivity,wrist,tilt,twist] of [['calm',25,25,30],['agile',12,12,15]])assert.deepEqual(simpleFlightSettings({...DEFAULT_SIMPLE_SETTINGS,sensitivity}),{...DEFAULT_FLIGHT_SETTINGS,maxSteerWrist:wrist,maxSteerTilt:tilt,maxSteerTwist:twist});
});
test('earlier sound choices carry over while earlier fine adjustments stay unused and untouched',()=>{
  const flight=JSON.stringify({maxTilt:12,maxBank:20,maxSteerWrist:12}),audio=JSON.stringify({sound:true,bgm:false,volume:80,vibration:false}),storage=store({'twist.flight-settings.v1':flight,'twist.feedback-settings.v1':audio});
  const value=loadSimpleSettings(storage);assert.deepEqual(value,{sensitivity:'agile',bgm:false,effects:true,vibration:false});
  assert.equal(simpleFlightSettings(value).maxBank,40);saveSimpleSettings(storage,{...value,bgm:true});
  assert.equal(loadSimpleSettings(storage).bgm,true);assert.equal(storage.values['twist.flight-settings.v1'],flight);assert.equal(storage.values['twist.feedback-settings.v1'],audio);
  assert.equal(loadSimpleSettings(store({'twist.feedback-settings.v1':'{"sound":false}'})).effects,false);
});
test('sound choices are independent, and several tunes play in turn',()=>{
  const quiet=simpleFeedbackSettings({...DEFAULT_SIMPLE_SETTINGS,effects:false});assert.equal(quiet.sound,true);assert.equal(quiet.bgm,true);
  for(const key of ['sfx','speedSound','vario','pullUpVoice','passbySound'])assert.equal(quiet[key],false,key);
  assert.equal(simpleFlightSettings({...DEFAULT_SIMPLE_SETTINGS,effects:false}).audioGuidance,false);
  assert.equal(simpleFeedbackSettings({...DEFAULT_SIMPLE_SETTINGS,bgm:false,effects:false}).sound,false);assert.equal(quiet.musicSet,'current');
});
