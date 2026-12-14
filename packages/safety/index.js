// @terrain/safety: Help now for every app in the suite. Data only, no framework, works offline.
import data from './lines.json' with { type: 'json' };

/** Crisis lines with Call (and Text where offered) numbers, by region. */
export const LINES = data.lines;
/** Where to find a line in any other country. */
export const ELSEWHERE = data.elsewhere;
/** The first sentence of every Help now screen. */
export const EMERGENCY = data.emergency;
/** Five-senses grounding, one step at a time. */
export const GROUNDING = data.grounding;
/** A calm level (0 to 100) below which an app offers Help now beside its own tools. */
export const LOW_CALM = data.lowCalm;

/** Digits and + only, for tel: and sms: links. */
export const dial = (n) => String(n).replace(/[^\d+]/g, '');
export const telHref = (n) => `tel:${dial(n)}`;
export const smsHref = (n) => `sms:${dial(n)}`;
