// AJ3: ~60 curated interests for the onboarding picker, grouped. Imported ONLY by the lazy Customize
// tab + For-You surfaces, so it never lands in the initial chunk. CB's likely picks are flagged
// `cb:true` (pre-SUGGESTED, never auto-followed).
export const CURATED = [
  // Energy (CB focus)
  { type: 'topic', label: 'LNG', group: 'Energy', cb: true },
  { type: 'topic', label: 'Natural gas', group: 'Energy', cb: true },
  { type: 'topic', label: 'Oil prices', group: 'Energy', cb: true },
  { type: 'topic', label: 'ERCOT', group: 'Energy', cb: true },
  { type: 'topic', label: 'Refining', group: 'Energy' },
  { type: 'topic', label: 'Pipelines', group: 'Energy' },
  { type: 'topic', label: 'Renewables', group: 'Energy' },
  { type: 'topic', label: 'Nuclear', group: 'Energy' },
  { type: 'topic', label: 'Grid', group: 'Energy', cb: true },
  // AI & Tech
  { type: 'entity', label: 'OpenAI', group: 'AI & Tech', cb: true },
  { type: 'entity', label: 'Nvidia', group: 'AI & Tech', cb: true },
  { type: 'entity', label: 'Anthropic', group: 'AI & Tech' },
  { type: 'topic', label: 'Artificial intelligence', group: 'AI & Tech', cb: true },
  { type: 'topic', label: 'Data centers', group: 'AI & Tech' },
  { type: 'topic', label: 'Semiconductors', group: 'AI & Tech' },
  { type: 'entity', label: 'Apple', group: 'AI & Tech' },
  { type: 'entity', label: 'Google', group: 'AI & Tech' },
  { type: 'entity', label: 'Microsoft', group: 'AI & Tech' },
  // Markets
  { type: 'topic', label: 'Federal Reserve', group: 'Markets', cb: true },
  { type: 'topic', label: 'Interest rates', group: 'Markets', cb: true },
  { type: 'topic', label: 'Inflation', group: 'Markets' },
  { type: 'topic', label: 'S&P 500', group: 'Markets' },
  { type: 'topic', label: 'Earnings', group: 'Markets' },
  { type: 'topic', label: 'Bitcoin', group: 'Markets' },
  { type: 'topic', label: 'Housing market', group: 'Markets' },
  // Houston / local (CB)
  { type: 'place', label: 'Houston', group: 'Houston', cb: true },
  { type: 'place', label: 'Bellaire', group: 'Houston', cb: true },
  { type: 'place', label: 'Meyerland', group: 'Houston', cb: true },
  { type: 'place', label: 'River Oaks', group: 'Houston' },
  { type: 'place', label: 'West University', group: 'Houston' },
  { type: 'topic', label: 'Harris County', group: 'Houston' },
  { type: 'topic', label: 'Houston flooding', group: 'Houston', cb: true },
  // Sports
  { type: 'team', label: 'Houston Texans', group: 'Sports', cb: true },
  { type: 'team', label: 'Houston Rockets', group: 'Sports' },
  { type: 'team', label: 'Houston Astros', group: 'Sports', cb: true },
  { type: 'topic', label: 'NFL', group: 'Sports' },
  { type: 'topic', label: 'College football', group: 'Sports' },
  { type: 'topic', label: 'NBA', group: 'Sports' },
  // World
  { type: 'topic', label: 'Ukraine', group: 'World' },
  { type: 'topic', label: 'Middle East', group: 'World' },
  { type: 'topic', label: 'China', group: 'World' },
  { type: 'topic', label: 'Elections', group: 'World' },
  { type: 'topic', label: 'Immigration', group: 'World' },
  { type: 'topic', label: 'Climate', group: 'World' },
  // Science & Health
  { type: 'topic', label: 'Space', group: 'Science' },
  { type: 'topic', label: 'NASA', group: 'Science' },
  { type: 'topic', label: 'Physics', group: 'Science' },
  { type: 'topic', label: 'Biotech', group: 'Health' },
  { type: 'topic', label: 'Public health', group: 'Health' },
  { type: 'topic', label: 'Mental health', group: 'Health' },
  { type: 'topic', label: 'Nutrition', group: 'Health' },
  // Business & Energy companies
  { type: 'entity', label: 'ExxonMobil', group: 'Energy' },
  { type: 'entity', label: 'Chevron', group: 'Energy' },
  { type: 'entity', label: 'Tesla', group: 'Markets' },
  { type: 'entity', label: 'Amazon', group: 'Markets' },
  { type: 'topic', label: 'Startups', group: 'Markets' },
  { type: 'topic', label: 'Mergers', group: 'Markets' },
  { type: 'topic', label: 'Supply chain', group: 'Markets' },
  { type: 'topic', label: 'Electric vehicles', group: 'AI & Tech' },
  { type: 'topic', label: 'Cybersecurity', group: 'AI & Tech' },
];
export const CURATED_GROUPS = [...new Set(CURATED.map((c) => c.group))];
