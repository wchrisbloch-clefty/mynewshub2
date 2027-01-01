// Apply a downloaded profile onto local state (+ localStorage), keying defensively. Round 27: moved out of App.jsx as it was, except `feeds`
// (R174); only a signed-in device loads it. `c`: the app's state and setters, as they are when the answer arrives.
import { mergeVoices } from '../voices/model.js';
import { addOnce } from '../feeds-migrate/once.js';
import { FEEDS_MIG_V } from '../feeds-migrate/version.js';

// R174: an account from before the new feeds gets those THIS device still has, as they stand here; afterwards (hub.f27) the account's list is the list.
export const feedsFrom = (cfg, defaults, local, on = true) => (on && !(cfg.hub && cfg.hub.f27) ? addOnce(cfg.feeds, defaults, local) : cfg.feeds);

export function applyCloudConfig(cfg, c) {
  if (!cfg || typeof cfg !== 'object') return;
  const { ld, sv } = c, put = (key, val, setter) => { if (val !== undefined && val !== null) { setter(val); sv(key, val); } };
  // Removal tombstones are UNIONed (never clobbered) with the local set, then the
  // pulled teams/myTeams are filtered through them. This is what stops an old cloud
  // profile that still holds a removed default from resurrecting it on sign-in.
  const mergedRemoved = Array.from(new Set([...(c.removedTeams || []), ...((Array.isArray(cfg.removedTeams) ? cfg.removedTeams : []))]));
  put('removedTeams', mergedRemoved, c.setRemovedTeams);
  const tomb = new Set(mergedRemoved);
  const dropTomb = (list, nameOf) => (Array.isArray(list) ? list.filter(t => !tomb.has(c.teamKeyOf(nameOf(t), t.league))) : list);
  put('kw', cfg.kw, c.setKw);
  put('teams', dropTomb(cfg.teams, t => t.team || t.name), c.setTeams);
  if (cfg.feeds) { put('feeds', feedsFrom(cfg, c.DEFAULT_FEEDS, ld('feeds', c.DEFAULT_FEEDS), c.NEW_FEEDS), c.setFeeds); sv('feedsMigV', FEEDS_MIG_V); } // the older upgrades never run over an account's list
  put('alerts', cfg.alerts, c.setAlerts);
  put('urgent', cfg.urgent, c.setUrgent);
  put('social', cfg.social, c.setSocial);
  put('watchlist', cfg.watchlist, c.setWatchlist);
  put('weatherCities', cfg.weatherCities, c.setWeatherCities);
  put('hiddenIndices', cfg.hiddenIndices, c.setHiddenIndices);
  put('briefingExclude', cfg.briefingExclude, c.setBriefingExclude);
  put('briefingSources', cfg.briefingSources, c.setBriefingSources);
  put('myTeams', cfg.myTeams ? dropTomb(c.normalizeMyTeams(cfg.myTeams), t => t.name) : cfg.myTeams, c.setMyTeams);
  put('myTopics', cfg.myTopics, c.setMyTopics);
  if (cfg.hub) c.setHub(cfg.hub); // the parts this device has and the account has not are kept
  // this device's own choices join the account once; from then on the account's copy is the one
  if (cfg.interestMeta) { put('interestMeta', ld('metaSynced', 0) ? cfg.interestMeta : { ...c.interestMeta, ...cfg.interestMeta }, c.setInterestMeta); sv('metaSynced', 1); }
  // E1: voices — same union-merge + tombstone contract as teams, via the model.
  const mergedVoiceTombs = Array.from(new Set([...(c.voiceTombstones || []), ...(Array.isArray(cfg.voiceTombstones) ? cfg.voiceTombstones : [])]));
  put('voiceTombstones', mergedVoiceTombs, c.setVoiceTombstones);
  if (cfg.voices !== undefined) put('voices', mergeVoices(c.voices, Array.isArray(cfg.voices) ? cfg.voices : [], mergedVoiceTombs), c.setVoices);
}
