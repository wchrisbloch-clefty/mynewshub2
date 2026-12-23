import { X as XIcon, Sun, Moon } from 'lucide-react';

export function AuthModal({ onClose, onSend, status, email, setEmail, userId, onSignOut, dark, setDark }) {
  const overlay = {position:'fixed',inset:0,background:'rgba(0,0,0,.45)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999,padding:16};
  const card = {position:'relative',background:'var(--surface,var(--on-media))',color:'var(--text,var(--black))',width:'min(94vw,380px)',borderRadius:14,padding:'26px 24px',boxShadow:'0 12px 40px rgba(0,0,0,.28)',border:'1px solid var(--border,var(--line-muted))'};
  const input = {width:'100%',padding:'11px 12px',border:'1px solid var(--border,var(--line-muted))',borderRadius:9,fontSize:15,margin:'0 0 12px',boxSizing:'border-box',background:'var(--surface2,var(--on-media))',color:'inherit'};
  const btn = {width:'100%',padding:'11px 12px',border:'none',borderRadius:9,background:'var(--accent)',color:'var(--on-media)',fontSize:15,fontWeight:600,cursor:'pointer',opacity:(status==='sending')?0.6:1};
  return (
    <div style={overlay} onClick={onClose}>
      <div style={card} onClick={e=>e.stopPropagation()}>
        <button onClick={onClose} style={{position:'absolute',top:12,right:14,border:'none',background:'none',fontSize:18,cursor:'pointer',color:'inherit',lineHeight:1}}><XIcon size={13} aria-hidden="true"/></button>
        {/* AV.2 A5 (D8): Appearance lives in the Account menu now (was a nav icon). */}
        {setDark && (
          <button type="button" className="auth-theme-btn" onClick={() => setDark(d => !d)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dark ? <Sun size={18} aria-hidden="true"/> : <Moon size={18} aria-hidden="true"/>}
            <span>{dark ? 'Light mode' : 'Dark mode'}</span>
          </button>
        )}
        {userId ? (
          <>
            <h3 style={{margin:'0 0 6px',fontSize:18}}>You're signed in</h3>
            <p style={{margin:'0 0 18px',fontSize:14,opacity:.7}}>Your keywords, teams and sources sync across your devices.</p>
            <button style={{...btn,background:'var(--red)'}} onClick={onSignOut}>Sign out</button>
          </>
        ) : (
          <>
            <h3 style={{margin:'0 0 6px',fontSize:18}}>Sign in to sync</h3>
            <p style={{margin:'0 0 18px',fontSize:14,opacity:.7}}>Enter your email and we'll send a magic sign-in link. No password needed.</p>
            <input style={input} type="email" placeholder="you@example.com" value={email}
              onChange={e=>setEmail(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')onSend();}} autoFocus/>
            <button style={btn} onClick={onSend} disabled={status==='sending'||!email}>
              {status==='sending'?'Sending…':'Send magic link'}
            </button>
            {status==='sent' && <p style={{margin:'12px 0 0',fontSize:13,color:'var(--green)'}}>Check your email for the sign-in link.</p>}
            {status==='error' && <p style={{margin:'12px 0 0',fontSize:13,color:'var(--red)'}}>Couldn't send the link. Check the address and try again.</p>}
          </>
        )}
      </div>
    </div>
  );
}
