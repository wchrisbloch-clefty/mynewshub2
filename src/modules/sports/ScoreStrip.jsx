// The Sports page's score strip (moved out of App.jsx in R115 so it loads with that page). `parts` = the tile and helpers Home's bar shares.
import { useEffect, useMemo } from 'react';
import { useScores, loadScores as loadScoresStore, anyLiveGame } from '../../state';
import { dbgPoll } from '../debug';

export function SportsScoreStrip({ sportTab = 'all', teams, parts }) {
  const { ScoreTile, isGameActive, leagueShown, favoriteInList, SCORE_LEAGUE_LABEL } = parts;
  // I3: the strip subscribes to the scores store ITSELF and does the per-tab filtering,
  // so a live-score tick re-renders ONLY this strip — not the whole SportsPage (feed,
  // rails, State of Play). It also hosts the 120s live poll (the single live-scores
  // interval, moved here from SportsPage — no new setInterval).
  const { scores: allScores } = useScores();
  const scores = useMemo(
    () => sportTab === 'all' ? allScores : { [sportTab]: allScores[sportTab] || [] },
    [allScores, sportTab]);
  const hasLiveGame = anyLiveGame(allScores);
  useEffect(() => {
    if (!hasLiveGame) return;
    let stopped = false;
    const tick = () => { if (typeof document !== 'undefined' && document.hidden) return; dbgPoll('live-scores'); loadScoresStore(); };
    const iv = setInterval(tick, 120000);
    const onVis = () => { if (!document.hidden && !stopped) loadScoresStore(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stopped = true; clearInterval(iv); document.removeEventListener('visibilitychange', onVis); };
  }, [hasLiveGame]);
  const tiles = useMemo(() => {
    // Keep each game's league key so the shared tile can show a consistent badge.
    const all = Object.entries(scores || {})
      .flatMap(([key, gs]) => (gs || []).map(g => ({ ...g, _league: key })))
      .filter(isGameActive).filter(leagueShown(teams));
    if (!all.length) return [];
    const isFav  = g => !!favoriteInList(g, teams);
    // Chronological: live first, upcoming by start time, finals by recency; favs float up within each group
    return [...all].sort((a, b) => {
      const favDiff = (isFav(b)?1:0) - (isFav(a)?1:0);
      if (favDiff !== 0) return favDiff;
      const stateOrd = g => g.state === 'in' ? 0 : g.state === 'pre' ? 1 : g.state === 'post' ? 2 : 3;
      const soDiff = stateOrd(a) - stateOrd(b);
      if (soDiff !== 0) return soDiff;
      const ta = a.date ? new Date(a.date).getTime() : 0;
      const tb = b.date ? new Date(b.date).getTime() : 0;
      return stateOrd(a) === 2 ? tb - ta : ta - tb; // finals newest first; live/upcoming earliest first
    }).slice(0, 14)
      .map(g => ({ ...g, _fav: isFav(g), _leagueLabel: SCORE_LEAGUE_LABEL[g._league] || (g._league || '').toUpperCase() }));
  }, [scores, teams]);

  if (tiles.length === 0) return (
    <div className="sports-score-strip empty" data-no-swipe>
      <span className="sports-score-strip-empty">No games today across selected leagues</span>
    </div>
  );

  return (
    <div className="sports-score-strip" data-no-swipe>
      <div className="score-strip-scroll sports-score-strip-inner" data-no-swipe>
        {tiles.map(g => <ScoreTile key={g.id} g={g}/>)}
      </div>
    </div>
  );
}
