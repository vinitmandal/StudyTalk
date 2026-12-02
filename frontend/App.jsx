import { useEffect, useState } from "react";
import AuthDialog from "./AuthDialog.jsx";
import Dashboard from "./Dashboard.jsx";
import { clearSession, getSession } from "./api.js";
import "./study-talk.css";

const features = [
  { icon: "💬", title: "Private Chat", desc: "Message accepted friends and share photos, files, voice notes, and videos.", tag: "Available to friends" },
  { icon: "📹", title: "Voice & Video Calls", desc: "Meet study partners through private, opt-in random calls.", tag: "Available now" },
  { icon: "📚", title: "Study Materials", desc: "Share notes, PDFs, links, and useful learning resources in one place.", tag: "In development" },
  { icon: "👥", title: "Study Groups", desc: "Create private group chats with accepted friends and study together.", tag: "Available now" },
  { icon: "🧠", title: "Collaborative Learning", desc: "Exchange ideas, ask doubts, and learn more effectively together.", tag: "In development" },
  { icon: "🛡️", title: "Privacy First", desc: "Use system-generated usernames to help keep your personal identity private.", tag: "Account privacy" },
];

const steps = [
  ["01", "Create your space", "Join StudyTalk and use your student profile to get started."],
  ["02", "Find your people", "Connect with classmates or create a group for a subject or project."],
  ["03", "Learn together", "Chat, call, share resources, and make progress as a team."],
];

function Icon({ children }) {
  return <span className="st-icon" aria-hidden="true">{children}</span>;
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [lightMode, setLightMode] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [session, setSession] = useState(() => getSession());

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    const handleExpiredSession = () => setSession(null);
    window.addEventListener("studytalk:session-expired", handleExpiredSession);
    return () => window.removeEventListener("studytalk:session-expired", handleExpiredSession);
  }, []);

  useEffect(() => {
    if (!session) return undefined;
    const timeout = window.setTimeout(() => {
      clearSession();
      setSession(null);
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [session]);

  if (session) {
    return <Dashboard session={session} lightMode={lightMode}
      onThemeToggle={() => setLightMode(!lightMode)}
      onSignOut={() => { clearSession(); setSession(null); }} />;
  }

  return (
    <main className={`studytalk ${lightMode ? "light-mode" : ""}`}>
      <header className="st-header">
        <a className="st-brand" href="#home" onClick={closeMenu} aria-label="StudyTalk home">
          <span className="st-brand-mark">🎓</span>
          <span>Study<span>Talk</span></span>
        </a>

        <button
          className="st-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav className={`st-nav ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <a className="active" href="#home" onClick={closeMenu}>Home</a>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#about" onClick={closeMenu}>About</a>
        </nav>

        <div className="st-header-actions">
          <button className="st-theme-button" type="button" onClick={() => setLightMode(!lightMode)} aria-label="Toggle color theme">
            {lightMode ? "🌙" : "☀️"}
          </button>
          <a className="st-button st-button-quiet" href="#contact">Contact</a>
          {session ? (
            <div className="st-account-actions">
              <span className="st-account-name">{session.student.username}</span>
              <button className="st-button st-button-primary st-button-small" type="button" onClick={() => {
                clearSession();
                setSession(null);
              }}>Sign out</button>
            </div>
          ) : (
            <button className="st-button st-button-primary st-button-small" type="button" onClick={() => setAuthOpen(true)}>Get started <span>↗</span></button>
          )}
        </div>
      </header>

      <section className="st-hero st-shell" id="home">
        <div className="st-hero-copy">
          <div className="st-eyebrow"><span className="st-live-dot" /> FOR STUDENTS, BY STUDENTS</div>
          <h1>Connect. Learn.<br />Collaborate with <span>StudyTalk.</span></h1>
          <p className="st-hero-description">
            A privacy-focused student learning platform in development. Create an account with
            a generated username; private chats and random calls are available after you connect with friends.
            Private groups are available with accepted friends; dedicated study-material libraries are still being built.
          </p>
          <div className="st-hero-actions">
              {!session && <button className="st-button st-button-primary" type="button" onClick={() => setAuthOpen(true)}>Create a student account <span>→</span></button>}
              <a className="st-button st-button-primary" href="#features">Explore StudyTalk <span>→</span></a>
            <a className="st-button st-button-secondary" href="#how-it-works"><span className="st-play">▶</span> How it works</a>
          </div>
          <div className="st-trust-row">
            <div><Icon>🛡️</Icon><span><b>Privacy first</b><small>System-generated usernames</small></span></div>
            <div><Icon>⚡</Icon><span><b>Growing platform</b><small>More features in development</small></span></div>
            <div><Icon>🤝</Icon><span><b>Collaborative</b><small>Study together</small></span></div>
          </div>
        </div>

        <div className="st-hero-art" aria-label="Illustration of a student workspace and StudyTalk chat interface">
          <div className="st-orbit orbit-one" />
          <div className="st-orbit orbit-two" />
          <div className="st-plant">🪴</div>
          <div className="st-book-stack"><div>DSA</div><div>DBMS</div><div>OOP</div></div>
          <div className="st-desk-card">
            <div className="st-window-top"><span className="st-mini-logo">🎓 StudyTalk</span><span>•••</span></div>
            <div className="st-chat-layout">
              <aside className="st-chat-side"><b>Workspace</b><span className="selected">▣ Chats</span><span>♧ Groups</span><span>▤ Materials</span><span>☎ Calls</span></aside>
              <div className="st-chat-main">
                <div className="st-chat-heading"><span className="st-avatar">C</span><span><b>CSE Study Group</b><small>12 members online</small></span></div>
                <div className="st-message received">Has anyone completed the OOP notes?</div>
                <div className="st-message sent">Yes! Sharing them here. ✨</div>
                <div className="st-file"><span>📕</span><span><b>OOP_Notes.pdf</b><small>PDF · Study material</small></span><span>↓</span></div>
                <div className="st-input-demo">Write a message... <span>➤</span></div>
              </div>
            </div>
          </div>
          <div className="st-mug">☕<small>Study mode</small></div>
          <div className="st-note">Study ✓<br />Discuss ✓<br />Collaborate ✓</div>
          <div className="st-art-caption">Your campus, connected.</div>
        </div>
      </section>

      <section className="st-feature-section st-shell" id="features">
        <div className="st-section-heading">
          <div><span className="st-section-kicker">THE STUDYTALK ROADMAP</span><h2>Tools for your <span>learning journey</span></h2></div>
          <p>Private chats, groups, and random calls are available in your workspace. Dedicated study-material libraries are still in development.</p>
        </div>
        <div className="st-feature-grid">
          {features.map((feature) => (
            <article className="st-feature-card" key={feature.title}>
              <div className="st-feature-icon"><Icon>{feature.icon}</Icon></div>
              <span className="st-card-tag">{feature.tag}</span>
              <h3>{feature.title}</h3>
              <p>{feature.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="st-how-section st-shell" id="how-it-works">
        <div className="st-how-visual">
          <div className="st-phone">
            <div className="st-phone-notch" />
            <div className="st-phone-logo">🎓</div>
            <b>StudyTalk</b>
            <span>Learn better, together.</span>
            <div className="st-phone-bubbles"><i /><i /><i /></div>
          </div>
          <div className="st-floating-card"><span>🟢</span><div><b>Study group active</b><small>Keep the conversation going</small></div></div>
          <div className="st-glow-disc" />
        </div>
        <div className="st-how-copy" id="about">
          <span className="st-section-kicker">SIMPLE BY DESIGN</span>
          <h2>More than a chat app.<br /><span>A place to grow together.</span></h2>
          <p>StudyTalk brings communication, resources, and collaboration into one connected learning experience.</p>
          <div className="st-steps">
            {steps.map(([number, title, description]) => (
              <div className="st-step" key={number}><span>{number}</span><div><b>{title}</b><p>{description}</p></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="st-privacy st-shell">
        <div className="st-privacy-icon">🔐</div>
        <div><span className="st-section-kicker">YOUR SPACE, YOUR CONTROL</span><h2>Built with student privacy in mind.</h2><p>StudyTalk is designed around safer student interaction, including system-generated usernames that help protect personal identity.</p></div>
        <a className="st-button st-button-secondary" href="#contact">Learn more <span>→</span></a>
      </section>

      <section className="st-cta st-shell" id="contact">
        <div className="st-cta-glow" />
        <span className="st-section-kicker">READY TO LEARN TOGETHER?</span>
        <h2>Make every conversation<br /><span>count toward something.</span></h2>
        <p>Connect with your learning community and make collaboration part of your everyday routine.</p>
        {session
          ? <p className="st-demo-note">Signed in as <b>{session.student.username}</b>. Your student username is private to your account.</p>
          : <button className="st-button st-button-primary" type="button" onClick={() => setAuthOpen(true)}>Create your account <span>→</span></button>}
        <small className="st-demo-note">Account registration and sign-in connect to the StudyTalk API.</small>
      </section>

      <footer className="st-footer st-shell">
        <a className="st-brand" href="#home"><span className="st-brand-mark">🎓</span><span>Study<span>Talk</span></span></a>
        <p>Connect • Learn • Collaborate</p>
        <span>© {new Date().getFullYear()} StudyTalk. Built for students.</span>
      </footer>
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={(nextSession) => {
        setSession(nextSession);
        setAuthOpen(false);
      }} />}
    </main>
  );
}
