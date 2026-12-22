// AL1 — ONE weather detail surface (lazy). Bottom sheet on phone, popover on desktop (CSS).
// Both cities side by side: now, feels, local time, high/low, 3-day outlook, severe badge.
// Presentational: it renders the shared weather `data` the header already fetched (no 2nd fetch).
import './weather-sheet.css';
import { isSevere, localTime } from './wx.js';
import { ListenButton } from '../listen/ListenStub.jsx'; // R62

export default function WeatherSheet({ data = [], onClose }){
  const now = new Date();
  return (
    <div className="wxs-scrim" role="dialog" aria-modal="true" aria-label="Weather" onClick={onClose}>
      <div className="wxs-sheet" onClick={e => e.stopPropagation()}>
        <div className="wxs-head">
          <span className="wxs-title">Weather</span>
          {data.length > 0 && <ListenButton target="module:weather"/>}
          <button className="wxs-close" onClick={onClose} aria-label="Close weather">✕</button>
        </div>
        {data.length === 0 && <div className="wxs-empty">Weather unavailable</div>}
        <div className="wxs-cities">
          {data.map((wx, ci) => (
            <div key={ci} className="wxs-city">
              <div className="wxs-city-top">
                <span className="wxs-city-name">{wx.name}</span>
                <span className="wxs-city-time tnum">{localTime(wx.tz, now)}</span>
              </div>
              <div className="wxs-now">
                <span className="wxs-now-temp tnum">{wx.temp}°</span>
                <span className="wxs-now-desc">{wx.desc}</span>
              </div>
              <div className="wxs-now-sub">Feels {wx.feels}° · Wind {wx.wind} mph</div>
              {isSevere(wx) && <span className="wxs-severe">⚠ Severe weather</span>}
              <div className="wxs-days">
                {(wx.daily || []).map((d, i) => (
                  <div key={i} className="wxs-day">
                    <span className="wxs-day-name">{i === 0 ? 'Today' : d.day}</span>
                    <span className="wxs-day-desc">{d.desc}</span>
                    <span className="wxs-day-temp tnum"><strong>{d.hi}°</strong> <span className="wxs-day-lo">{d.lo}°</span></span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
