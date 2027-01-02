/** The player's settings: a few choices in words on top of the standard values.
 * The fine adjustments of the development screen (?dev=1) keep their own storage and are neither used nor changed here. */
import {DEFAULT_FLIGHT_SETTINGS,normalizeFlightSettings,loadFlightSettings} from './flight-settings.js';
import {normalizeFeedbackSettings,loadFeedbackSettings} from './feedback/settings.js';

export const SIMPLE_SETTINGS_KEY='twist.simple-settings.v1';
/** Phone angle for the full turn, for each way of steering. "normal" is the standard value. */
export const SENSITIVITY_ANGLES=Object.freeze({
  calm:Object.freeze({maxSteerWrist:25,maxSteerTilt:25,maxSteerTwist:30}),
  normal:Object.freeze({maxSteerWrist:DEFAULT_FLIGHT_SETTINGS.maxSteerWrist,maxSteerTilt:DEFAULT_FLIGHT_SETTINGS.maxSteerTilt,maxSteerTwist:DEFAULT_FLIGHT_SETTINGS.maxSteerTwist}),
  agile:Object.freeze({maxSteerWrist:12,maxSteerTilt:12,maxSteerTwist:15}),
});
/** Players hear several tunes in turn; which ones is decided by the music catalogue. */
export const FLIGHT_MUSIC_SET='current';
export const DEFAULT_SIMPLE_SETTINGS=Object.freeze({sensitivity:'normal',bgm:true,effects:true,vibration:true});

export function normalizeSimpleSettings(value,base=DEFAULT_SIMPLE_SETTINGS){
  return {sensitivity:Object.hasOwn(SENSITIVITY_ANGLES,value?.sensitivity??'')?value.sensitivity:base.sensitivity,
    ...Object.fromEntries(['bgm','effects','vibration'].map(key=>[key,typeof value?.[key]==='boolean'?value[key]:base[key]]))};
}
/** Sound switched off, or a preset chosen, in the earlier settings screen stays as it was. */
function earlierChoices(storage){
  const feedback=loadFeedbackSettings(storage),flight=loadFlightSettings(storage),audible=feedback.sound&&feedback.volume>0;
  return {sensitivity:flight.maxSteerWrist===SENSITIVITY_ANGLES.calm.maxSteerWrist?'calm':flight.maxSteerWrist===SENSITIVITY_ANGLES.agile.maxSteerWrist?'agile':'normal',
    bgm:audible&&feedback.bgm,effects:audible&&feedback.sfx,vibration:feedback.vibration};
}
export function loadSimpleSettings(storage){
  let value=null;try{value=JSON.parse(storage.getItem(SIMPLE_SETTINGS_KEY));}catch{/* Start from the earlier choices. */}
  return normalizeSimpleSettings(value,earlierChoices(storage));
}
export function saveSimpleSettings(storage,value){
  try{storage.setItem(SIMPLE_SETTINGS_KEY,JSON.stringify(normalizeSimpleSettings(value)));return true;}catch{return false;}
}
export function simpleFlightSettings(value){
  const {sensitivity,effects}=normalizeSimpleSettings(value);
  return normalizeFlightSettings({...SENSITIVITY_ANGLES[sensitivity],audioGuidance:effects});
}
export function simpleFeedbackSettings(value){
  const {bgm,effects,vibration}=normalizeSimpleSettings(value);
  return normalizeFeedbackSettings({musicSet:FLIGHT_MUSIC_SET,sound:bgm||effects,bgm,sfx:effects,speedSound:effects,vario:effects,pullUpVoice:effects,passbySound:effects,vibration});
}
