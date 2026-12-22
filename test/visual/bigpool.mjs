// R68 helper — a deterministic ~2,000-title pool over every category (headline-shaped, mostly distinct,
// with real multi-outlet repeats) so startup cost is measured at the size CB's live window has.
const S1 = 'Senate Treasury Pentagon Nvidia Boeing Tesla Exxon Chevron Apple Google Microsoft Amazon Pfizer Moderna Delta United FEMA NASA SpaceX Kroger Walmart Target Disney Netflix Spotify Ford Toyota Intel Oracle Cisco Pepsi Nike Merck Uber Lyft Airbus Siemens Shell Equinor Visa'.split(' ');
const V1 = 'approves delays sues expands cuts raises probes blocks wins loses recalls opens closes tests weighs drops doubles freezes rejects unveils'.split(' ');
const O1 = 'budget merger lawsuit forecast contract tariff factory rollout launch recall audit pension battery satellite warehouse clinic pipeline refinery stadium library museum bridge tunnel harbor airport hospital vaccine curriculum orchard reservoir'.split(' ');
const P1 = 'Ohio Utah Iowa Maine Idaho Nevada Oregon Kansas Alaska Vermont Denver Boston Tampa Reno Tulsa Omaha Memphis Fresno Austin Dallas'.split(' ');
const A1 = 'quietly suddenly again formally abruptly narrowly unanimously reportedly'.split(' ');
export function bigPool({ perCat = 230, now = Date.now() } = {}) {
  const out = {}; let n = 0;
  for (const cat of ['general', 'sports', 'business', 'finance', 'bloom', 'tech', 'popculture', 'comedy', 'health']) out[cat] = Array.from({ length: perCat }, (_, i) => { n++;
    const h = (n * 2654435761) >>> 0;
    return { title: `${S1[h % S1.length]} ${A1[(h >> 5) % A1.length]} ${V1[(h >> 8) % V1.length]} ${O1[(h >> 13) % O1.length]} near ${P1[(h >> 18) % P1.length]} after ${O1[(h >> 9) % O1.length]} review ${n % 97}`, link: `https://pool.example/${cat}/${i}`, desc: 'A standfirst sentence for a pool story.', pubDate: new Date(now - (5 + i * 4) * 60000).toISOString(), ...(cat === 'general' ? { feeds: i % 5 ? [i % 8] : [i % 8, (i + 1) % 8, (i + 3) % 8] } : {}) }; });
  return out;
}
