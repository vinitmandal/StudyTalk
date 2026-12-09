import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BrainCircuit,
  Check,
  GraduationCap,
  LockKeyhole,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Play,
  ShieldCheck,
  Sun,
  Users,
  UsersRound,
  Video,
  X,
  Zap,
} from "lucide-react";
import AuthDialog from "./AuthDialog.jsx";
import AdminPanel from "./AdminPanel.jsx";
import Dashboard from "./Dashboard.jsx";
import { clearSession, getSession } from "./api.js";
import "./study-talk.css";

const features = [
  { icon: MessageCircle, title: "Private chat", desc: "Message accepted friends and share photos, files, voice notes, and videos.", tag: "For friends" },
  { icon: Video, title: "Voice and video", desc: "Meet study partners through private, opt-in random calls.", tag: "Available now" },
  { icon: BookOpen, title: "Study materials", desc: "Bring notes, PDFs, links, and useful learning resources into one place.", tag: "In development" },
  { icon: UsersRound, title: "Study groups", desc: "Create private group chats with accepted friends and study together.", tag: "Available now" },
  { icon: BrainCircuit, title: "Collaborative learning", desc: "Exchange ideas, ask doubts, and make progress with your peers.", tag: "In development" },
  { icon: ShieldCheck, title: "Privacy first", desc: "Use system-generated usernames to help protect your personal identity.", tag: "Account privacy" },
];

const steps = [
  { number: "01", title: "Create your space", description: "Join StudyTalk and use your student profile to get started.", icon: GraduationCap },
  { number: "02", title: "Find your people", description: "Connect with classmates or create a group for a subject or project.", icon: Users },
  { number: "03", title: "Learn together", description: "Chat, call, share resources, and make progress as a team.", icon: Zap },
];

export default function App() {
  if (window.location.pathname.startsWith("/admin")) {
    return <AdminPanel />;
  }
  return <StudentApp />;
}

function StudentApp() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeMode, setThemeMode] = useState(() => {
    const savedTheme = window.localStorage.getItem("studytalk.theme");
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";
  });
  const [lightMode, setLightMode] = useState(() => (
    window.localStorage.getItem("studytalk.theme") === "dark"
      ? false
      : window.localStorage.getItem("studytalk.theme") === "light"
        ? true
        : window.matchMedia("(prefers-color-scheme: light)").matches
  ));
  const [authOpen, setAuthOpen] = useState(false);
  const [session, setSession] = useState(() => getSession());

  const closeMenu = () => setMenuOpen(false);
  const changeThemeMode = (nextMode) => {
    setThemeMode(nextMode);
    window.localStorage.setItem("studytalk.theme", nextMode);
  };

  const toggleTheme = () => {
    const nextMode = lightMode ? "dark" : "light";
    changeThemeMode(nextMode);
  };

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const applySystemTheme = () => {
      if (themeMode === "system") setLightMode(media.matches);
    };
    applySystemTheme();
    media.addEventListener?.("change", applySystemTheme);
    return () => media.removeEventListener?.("change", applySystemTheme);
  }, [themeMode]);

  useEffect(() => {
    if (themeMode === "light") setLightMode(true);
    if (themeMode === "dark") setLightMode(false);
  }, [themeMode]);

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
      themeMode={themeMode} onThemeModeChange={changeThemeMode}
      onThemeToggle={toggleTheme}
      onSignOut={() => { clearSession(); setSession(null); }} />;
  }

  return (
    <main className={`studytalk st-landing ${lightMode ? "light-mode" : ""}`}>
      <header className="st-header st-landing-header">
        <a className="st-brand" href="#home" onClick={closeMenu} aria-label="StudyTalk home">
          <span className="st-brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></span>
          <span>Study<span>Talk</span></span>
        </a>

        <button
          className="st-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav className={`st-nav ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <a className="active" href="#home" onClick={closeMenu}>Home</a>
          <a href="#features" onClick={closeMenu}>Features</a>
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#about" onClick={closeMenu}>About</a>
        </nav>

        <div className="st-header-actions">
          <button className="st-theme-button" type="button" onClick={toggleTheme} aria-label={`Switch to ${lightMode ? "dark" : "light"} theme`}>
            {lightMode ? <Moon size={18} /> : <Sun size={18} />}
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
            <button className="st-button st-button-primary st-button-small" type="button" onClick={() => setAuthOpen(true)}>Get started <ArrowUpRight size={16} /></button>
          )}
        </div>
      </header>

      <section className="st-hero st-shell" id="home">
        <div className="st-hero-copy">
          <div className="st-eyebrow"><span className="st-live-dot" /> Student community</div>
          <h1>Study together.<br /><span>Move forward.</span></h1>
          <p className="st-hero-description">
            A focused place for private conversations, study groups, and voice or video calls.
            Connect safely with a generated student username, then learn together in your own space.
          </p>
          <div className="st-hero-actions">
              {!session && <button className="st-button st-button-primary" type="button" onClick={() => setAuthOpen(true)}>Create account <ArrowRight size={17} /></button>}
            <a className="st-button st-button-secondary" href="#how-it-works"><Play size={15} fill="currentColor" /> How it works</a>
          </div>
          <div className="st-trust-row">
            <div><span className="st-trust-icon"><LockKeyhole size={17} /></span><span><b>Privacy first</b><small>Generated usernames</small></span></div>
            <div><span className="st-trust-icon"><Zap size={17} /></span><span><b>Built for focus</b><small>Simple study tools</small></span></div>
            <div><span className="st-trust-icon"><Users size={17} /></span><span><b>Better together</b><small>Friends and groups</small></span></div>
          </div>
        </div>

        <div className="st-hero-preview" aria-label="StudyTalk workspace preview">
          <div className="st-preview-orb st-preview-orb-one" />
          <div className="st-preview-orb st-preview-orb-two" />
          <div className="st-preview-window">
            <aside className="st-preview-sidebar">
              <span className="st-preview-logo"><GraduationCap size={18} /></span>
              <span className="active"><MessageCircle size={16} /></span>
              <span><UsersRound size={16} /></span>
              <span><Phone size={16} /></span>
            </aside>
            <div className="st-preview-chat">
              <header>
                <span className="st-preview-avatar">CS</span>
                <span><b>Computer Science</b><small>8 members</small></span>
              </header>
              <div className="st-preview-thread">
                <div className="st-preview-message received">Does anyone have the OOP notes?</div>
                <div className="st-preview-message sent">Yes, I added them here.</div>
                <div className="st-preview-file"><BookOpen size={17} /><span><b>OOP Notes.pdf</b><small>Study material</small></span><Check size={15} /></div>
              </div>
              <div className="st-preview-input">Write a message... <ArrowRight size={15} /></div>
            </div>
          </div>
          <div className="st-preview-status"><span /> Study session active</div>
        </div>
      </section>

      <section className="st-feature-section st-shell" id="features">
        <div className="st-section-heading">
          <div><span className="st-section-kicker">STUDYTALK WORKSPACE</span><h2>Everything you need to <span>learn together</span></h2></div>
          <p>Private conversations, groups, and calls in one calm, focused environment.</p>
        </div>
        <div className="st-feature-grid">
          {features.map((feature) => (
            <article className="st-feature-card" key={feature.title}>
              <div className="st-feature-icon"><feature.icon size={22} /></div>
              <span className="st-card-tag">{feature.tag}</span>
              <h3>{feature.title}</h3>
              <p>{feature.desc}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="st-how-section st-shell" id="how-it-works">
        <div className="st-how-copy" id="about">
          <span className="st-section-kicker">SIMPLE BY DESIGN</span>
          <h2>A clear path to<br /><span>learning together.</span></h2>
          <p>StudyTalk keeps communication, groups, and calls easy to find so you can spend less time navigating and more time learning.</p>
          <div className="st-steps">
            {steps.map(({ number, title, description, icon: StepIcon }) => (
              <div className="st-step" key={number}><span><StepIcon size={17} /></span><div><b>{title}</b><p>{description}</p></div><small>{number}</small></div>
            ))}
          </div>
        </div>
        <div className="st-how-panel" aria-label="StudyTalk collaboration preview">
          <div className="st-how-panel-header"><span><span className="st-live-dot" /> Live study room</span><small>3 connected</small></div>
          <div className="st-how-panel-grid">
            <div><span className="st-person-avatar">A</span><b>Aisha</b><small>Present</small></div>
            <div><span className="st-person-avatar violet">R</span><b>Rohan</b><small>Present</small></div>
            <div><span className="st-person-avatar blue"><Video size={18} /></span><b>Study call</b><small>Ready</small></div>
          </div>
          <div className="st-how-panel-footer"><MessageCircle size={16} /><span>Discuss the next topic</span><ArrowRight size={16} /></div>
        </div>
      </section>

      <section className="st-privacy st-shell">
        <div className="st-privacy-icon"><LockKeyhole size={27} /></div>
        <div><span className="st-section-kicker">YOUR SPACE, YOUR CONTROL</span><h2>Built with student privacy in mind.</h2><p>StudyTalk is designed around safer student interaction, including system-generated usernames that help protect personal identity.</p></div>
        <a className="st-button st-button-secondary" href="#contact">Learn more <ArrowRight size={16} /></a>
      </section>

      <section className="st-cta st-shell" id="contact">
        <div className="st-cta-glow" />
        <span className="st-section-kicker">READY TO LEARN TOGETHER?</span>
        <h2>Make every conversation<br /><span>count toward something.</span></h2>
        <p>Connect with your learning community and make collaboration part of your everyday routine.</p>
        {session
          ? <p className="st-demo-note">Signed in as <b>{session.student.username}</b>. Your student username is private to your account.</p>
          : <button className="st-button st-button-primary" type="button" onClick={() => setAuthOpen(true)}>Create your account <ArrowRight size={17} /></button>}
        <small className="st-demo-note">Account registration and sign-in connect to the StudyTalk API.</small>
      </section>

      <footer className="st-footer st-shell">
        <a className="st-brand" href="#home"><span className="st-brand-mark"><GraduationCap size={18} /></span><span>Study<span>Talk</span></span></a>
        <p>Connect • Learn • Collaborate</p>
        <a className="st-admin-entry" href="/admin/login">Central admin</a>
        <span>© {new Date().getFullYear()} StudyTalk. Built for students.</span>
      </footer>
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={(nextSession) => {
        setSession(nextSession);
        setAuthOpen(false);
      }} />}
    </main>
  );
}
