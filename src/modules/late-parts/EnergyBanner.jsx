// The band over Energy's Latest when one of its tabs is picked. Moved out of App.jsx as it was, in Round 25.
export function EnergyBanner({ label, onBack }) {
  return (
              <div className="sport-hub-banner" style={{background:'linear-gradient(135deg,var(--accent) 0%,var(--accent) 100%)'}}>
                <div className="sport-hub-inner">
                  <div>
                    <div className="team-hub-title">{label}</div>
                    <div className="team-hub-count">Energy</div>
                  </div>
                  <button className="team-hub-back" onClick={onBack}>← All Energy</button>
                </div>
              </div>
  );
}
