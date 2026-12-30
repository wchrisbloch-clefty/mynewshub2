// R157: the words behind the chips of Energy, AI & Tech and Pop Culture. Only a tapped chip asks for them, so they are
// not in the first load; App.jsx fetches them when the browser is idle and, at the latest, when a chip opens.
const PC_KWS = {
  shows:  ['movie','film','tv','streaming','netflix','hbo','disney','show','series','premiere','season','episode','cinema','trailer','oscar','emmy','golden globe'],
  music:  ['album','music','song','artist','chart','grammy','billboard','concert','tour','release','single','rapper','singer','playlist','spotify','pop star'],
  books:  ['book','novel','author','bestseller','fiction','reading','publisher','memoir','nonfiction','literary','penguin','bestselling','new book'],
  comedy: ['comedy','comedian','stand-up','funny','humor','joke','sketch','snl','sitcom','comic','parody','satire'],
};
const EN_KWS = {
  upstream:   ['upstream','drilling','rig','exploration','wellhead','shale','fracking','permian','e&p','crude production','offshore drilling','wildcat'],
  midstream:  ['midstream','pipeline','terminal','ngl','gathering','lng export','compressor','storage hub','takeaway'],
  downstream: ['downstream','refinery','refining','petrochemical','gasoline','diesel','crack spread','fuel retail','refined products'],
  datacenter: ['data center','datacenter','hyperscale','ai power','load growth','grid demand'],
  power:   ['power','electric','grid','utility','electricity','megawatt','kilowatt','nuclear','coal','natural gas','transmission','substation','generation','powerplant','baseload'],
  oilgas:  ['oil','gas','petroleum','crude','refinery','pipeline','opec','brent','wti','shale','drilling','rig','barrel','lng','gasoline'],
  clean:   ['solar','wind','renewable','clean energy','battery','storage','ev','hydrogen','carbon','emissions','climate','sustainability','net zero','offshore wind'],
  markets: ['commodity','commodities','futures','spot price','energy prices','gas prices','oil prices','supply','demand','export','import'],
  policy:  ['policy','regulation','epa','federal','congress','legislation','tariff','subsidy','permit','department of energy','doe','ferc','administration','executive order','climate bill'],
};
const TECH_KWS = {
  aimodels:['ai model','llm','gpt','gemini','claude','llama','mistral','benchmark','frontier model','multimodal','anthropic','openai'],
  bigtech: ['apple','google','microsoft','amazon','meta','nvidia','antitrust','alphabet'],
  chips:   ['chip','semiconductor','gpu','tsmc','foundry','wafer','data center','hbm','asml'],
  startups:['startup','seed round','series a','series b','venture','funding round','valuation','founder','raise'],
};
const PC_QUERIES = {
  shows:'movies TV shows streaming news today', music:'music news trending albums today',
  books:'best books reading news today', comedy:'comedy entertainment news today',
};
const EN_QUERIES = {
  power:'power grid electricity utility news today', oilgas:'oil gas petroleum crude news today',
  clean:'clean energy solar wind renewable news today', markets:'energy commodity markets prices today',
  policy:'energy policy regulation government news today',
};
export const chipWords = (cat, key) => (({ popculture: PC_KWS, bloom: EN_KWS, tech: TECH_KWS })[cat] || {})[key] || [];
export const chipQuery = (cat, key) => (cat === 'bloom' ? EN_QUERIES[key] || `${key} energy news today` : PC_QUERIES[key] || `${key} pop culture news today`);
