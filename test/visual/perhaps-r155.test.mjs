// R155 — a "may" inside a quotation, or after a second part, does not make a told event a maybe. Pure.
import { load } from './dec29night.mjs';
const { get, ok, end } = await load(), { saysWhat, staysFirst } = await get('subject/index.js');
const Q = "US strikes Cuba and Trump suggests 'we may go all the way'";
for (const t of [Q, 'US strikes Cuba and Trump suggests ‘we may go all the way’', 'US strikes Cuba, "it could take weeks," Trump says', 'US strikes Cuba and oil prices could rise', 'US strikes Cuba in a major escalation']) ok(saysWhat(t), `says what happened: ${t}`);
for (const t of ['US may strike Cuba, officials say', 'Cuba strikes could raise oil prices', 'US and Israel may strike Iran', 'US strikes on Cuba and Venezuela could raise oil prices', "US strikes on Cuba could widen, Trump says 'soon'", 'US might strike Cuba and Venezuela', 'Why the US strikes Cuba', 'What US strikes on Cuba mean', 'Should the US strike Cuba?']) ok(!saysWhat(t), `does not: ${t}`);
const row = (title, n) => ({ title, _impParts: { outlets: n } }); ok(staysFirst(row(Q, 19), row('Democrats weigh response to Cuba strikes', 3)) < 0 && staysFirst(row(Q, 19), row('US strikes Cuba military sites', 3)) < 0, 'nineteen outlets keep their place before three');
end('PERHAPS-R155');
