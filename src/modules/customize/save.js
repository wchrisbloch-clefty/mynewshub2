// What Save in Customize does. Round 27: moved out of App.jsx as it was; `c` is the app's state setters.
export function saveCustomize({feeds:nf,kw:nk,alerts:na,urgent:nu,social:ns,watchlist:nw,teams:nt,weatherCities:nwx,hiddenIndices:ni,briefingExclude:nbe,briefingSources:nbs}, c) {
  c.setFeeds(nf);c.sv('feeds',nf);
  c.setKw(nk);c.sv('kw',nk);
  c.setAlerts(na);c.sv('alerts',na);
  if(nu){c.setUrgent(nu);c.sv('urgent',nu);}
  c.setSocial(ns);c.sv('social',ns);
  if(nw){c.setWatchlist(nw);c.sv('watchlist',nw);}
  if(nt){
    c.setTeams(nt);c.sv('teams',nt);
    // Keep tombstones in sync with the Customize edit: un-tombstone every team kept
    // in the saved list, and tombstone any seeded team the edit removed — so both
    // Customize removes and the Following-row × stay removed across a cloud sync.
    const keptKeys = new Set(nt.map(t => c.teamKeyOf(t.team || t.name, t.league)));
    const removedByEdit = (c.teams || []).map(t => c.teamKeyOf(t.team || t.name, t.league)).filter(k => !keptKeys.has(k));
    c.setRemovedTeams(prev => {
      const next = Array.from(new Set([...prev.filter(k => !keptKeys.has(k)), ...removedByEdit]));
      c.sv('removedTeams', next); return next;
    });
  }
  if(nwx){c.setWeatherCities(nwx);c.sv('weatherCities',nwx);}
  if(ni!=null){c.setHiddenIndices(ni);c.sv('hiddenIndices',ni);}
  if(nbe!=null){c.setBriefingExclude(nbe);c.sv('briefingExclude',nbe);}
  if(nbs!=null){c.setBriefingSources(nbs);c.sv('briefingSources',nbs);}
  c.setShowPanel(false);c.refreshAll();
}
