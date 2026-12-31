// Blood gases made from the Henderson-Hasselbalch equation and the usual compensation rules.
export const pH = (hco3, pco2) => 6.1 + Math.log10(hco3 / (0.0307 * pco2));
export const KINDS = { ma: 'Metabolic acidosis', mk: 'Metabolic alkalosis', ra: 'Respiratory acidosis', rk: 'Respiratory alkalosis' };
const STORY = {
  mag: ['Diabetes, vomiting, deep breathing', 'Diabetes, no insulin for two days', 'Septic shock after a perforated bowel', 'Kidney failure, missed two dialysis sessions', 'Found confused beside a bottle of antifreeze', 'Seizure that lasted twenty minutes'],
  man: ['Three days of watery diarrhoea', 'Six litres of saline during surgery', 'Kidney stones and poor growth since childhood'], mk: ['Vomiting for three days', 'High-dose diuretics for swollen legs', 'Constant suction through a stomach tube'],
  raa: ['Too much morphine after an operation', 'Severe asthma, now tiring', 'Fell asleep on opioids and alcohol'], rac: ['Forty years of smoking, chronic lung disease', 'Muscle disease, weak breathing for years'],
  rka: ['Panic attack in an exam hall', 'Sudden breathlessness after a long flight', 'Aspirin overdose an hour ago'], rkc: ['Fifth day at 5,500 metres', 'Three days on a ventilator set too fast'],
};
/** level 1: one clear problem. level 2 adds the anion gap and acute or chronic. */
export function makeCase(rnd = Math.random) {
  const r = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0], t = pick(['mag', 'mag', 'man', 'mk', 'mk', 'raa', 'rac', 'rka', 'rka', 'rkc']), story = pick(STORY[t]); let h, c, gap = r(8, 12), kind, why;
  if (t === 'mag' || t === 'man') { h = /saline/.test(story) ? r(14, 18) : r(6, 17); c = 1.5 * h + 8 + r(-1.6, 1.6); if (t === 'mag') gap = 24 - h + r(9, 13); kind = 'ma'; why = `HCO3- is low and explains the acidosis. Winter's formula expects PCO2 ${(1.5 * h + 8).toFixed(0)}, so the lungs are compensating. The gap is ${gap.toFixed(0)}: ${t === 'mag' ? 'high, so an acid has been added' : 'normal, so bicarbonate was lost or chloride was added'}.`; }
  if (t === 'mk') { h = r(32, 44); c = 40 + .7 * (h - 24) + r(-1.5, 1.5); kind = 'mk'; why = 'HCO3- is high and explains the alkalosis. PCO2 has risen a little to compensate.'; }
  if (t === 'raa' || t === 'rac') { c = r(58, 85); h = 24 + (t === 'raa' ? .1 : .38) * (c - 40) + r(-.6, .6); kind = 'ra'; why = t === 'raa' ? 'PCO2 is high and explains the acidosis. HCO3- has hardly moved, so this is recent.' : 'PCO2 is high, but HCO3- has climbed as well. The kidneys have had days to compensate, so this is chronic.'; }
  if (t === 'rka' || t === 'rkc') { c = r(18, 29); h = 24 - (t === 'rka' ? .2 : .45) * (40 - c) + r(-.6, .6); kind = 'rk'; why = t === 'rka' ? 'PCO2 is low and explains the alkalosis. HCO3- is close to normal, so this is recent.' : 'PCO2 is low and HCO3- has fallen with it. The kidneys have compensated, so this has lasted days.'; }
  h = Math.round(h); c = Math.round(c); const p = pH(h, c); if (p > 7.345 && p < 7.455) return makeCase(rnd); // the method starts from the pH, so it has to be off
  const na = Math.round(r(134, 144)), cl = Math.round(na - h - gap);
  return { type: t, kind, story, ph: p, hco3: h, pco2: c, na, cl, gap: na - cl - h, high: na - cl - h > 14, why };
}
export function readGas(h, c) {
  const p = pH(h, c), n = p >= 7.35 && p <= 7.45; if (n && h >= 22 && h <= 26 && c >= 35 && c <= 45) return 'Normal blood gas.';
  if (n) return h < 22 && c < 35 ? 'The pH is normal but both numbers are low: two problems at once, or a compensated one. A normal pH is not a healthy patient.' : h > 26 && c > 45 ? 'The pH is normal but both numbers are high: chronic CO2 retention that the kidneys have balanced, or two problems.' : 'Close to normal.';
  if (p < 7.35) { if (h < 22 && c > 45) return 'Metabolic and respiratory acidosis together. Dangerous.'; if (h < 22) { const e = 1.5 * h + 8; return `Metabolic acidosis. Expected PCO2 is ${e.toFixed(0)}. ${c > e + 2 ? 'It is higher than that, so breathing is failing as well.' : c < e - 2 ? 'It is lower than that, so there is a respiratory alkalosis too.' : 'The lungs are compensating well.'}`; } return h > 24 + .25 * (c - 40) ? 'Respiratory acidosis, with help from the kidneys: this has lasted for days.' : 'Respiratory acidosis, recent: the kidneys have not answered yet.'; }
  if (h > 26 && c < 35) return 'Metabolic and respiratory alkalosis together.'; if (h > 26) return `Metabolic alkalosis${c > 45 ? ', and the lungs are holding on to CO2 to compensate.' : '.'}`; return h < 24 - .35 * (40 - c) ? 'Respiratory alkalosis, with help from the kidneys: this has lasted for days.' : 'Respiratory alkalosis, recent: the kidneys have not answered yet.';
}
