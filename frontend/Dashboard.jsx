import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Home,
  Monitor,
  MoreHorizontal,
  Palette,
  MessageCircle,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Moon,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserPlus,
  UserCircle,
  UserRoundSearch,
  UsersRound,
} from "lucide-react";
import { apiRequest } from "./api.js";
import CallPanel from "./CallPanel.jsx";
import ChatSection from "./ChatSection.jsx";
import FriendSection from "./FriendSection.jsx";
import GroupSection from "./GroupSection.jsx";

const sections = ["Overview", "People", "Friends", "Chats", "Groups", "Calls", "Profile"];

const sectionIcons = {
  Overview: LayoutDashboard,
  People: UserRoundSearch,
  Friends: UsersRound,
  Chats: MessageCircle,
  Groups: UsersRound,
  Calls: Phone,
  Profile: UserCircle,
};

const overviewFeatures = [
  { icon: MessageCircle, title: "Conversations", description: "Chat privately with accepted friends. Send text, images, files, audio, and video.", section: "Chats" },
  { icon: UsersRound, title: "Groups", description: "Create a private group with accepted friends and study together.", section: "Groups" },
  { icon: BookOpen, title: "Study materials", description: "Uploads and sharing are not available yet.", section: null },
  { icon: Phone, title: "Calls", description: "Random one-to-one matching is available. Both students must join the call queue.", section: "Calls" },
];

export default function Dashboard({ session, lightMode, themeMode, onThemeModeChange, onThemeToggle, onSignOut }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => (
    window.localStorage.getItem("studytalk.sidebar") === "collapsed"
  ));
  const [section, setSection] = useState("Overview");
  const [profile, setProfile] = useState(session.student);
  const [displayName, setDisplayName] = useState(session.student.displayName || "");
  const [bio, setBio] = useState(session.student.bio || "");
  const [visibility, setVisibility] = useState(session.student.visibility || "USERNAME");
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState([]);
  const [callHistory, setCallHistory] = useState([]);
  const [callHistoryLoading, setCallHistoryLoading] = useState(true);
  const [callHistoryError, setCallHistoryError] = useState("");
  const [friendOverview, setFriendOverview] = useState({
    friends: [], incomingRequests: [], outgoingRequests: [], blockedUsers: [],
  });
  const [selectedChatUsername, setSelectedChatUsername] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copiedUsername, setCopiedUsername] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const loadCallHistory = useCallback(async (showLoading = false) => {
    if (showLoading) setCallHistoryLoading(true);
    setCallHistoryError("");
    try {
      const history = await apiRequest("/api/calls/logs", { session });
      setCallHistory(history);
    } catch (requestError) {
      setCallHistoryError(requestError.message);
    } finally {
      if (showLoading) setCallHistoryLoading(false);
    }
  }, [session]);

  const loadFriendOverview = useCallback(async () => {
    try {
      setFriendOverview(await apiRequest("/api/friends", { session }));
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    }
  }, [session]);

  useEffect(() => {
    let active = true;
    apiRequest("/api/me", { session })
      .then((currentProfile) => {
        if (!active) return;
        setProfile(currentProfile);
        setDisplayName(currentProfile.displayName);
        setBio(currentProfile.bio);
        setVisibility(currentProfile.visibility);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (section !== "Calls") return undefined;
    void loadCallHistory(true);
    const interval = window.setInterval(() => void loadCallHistory(), 5000);
    return () => window.clearInterval(interval);
  }, [section, loadCallHistory]);

  useEffect(() => {
    if (!["People", "Friends", "Chats", "Groups"].includes(section)) return undefined;
    void loadFriendOverview();
    const interval = window.setInterval(loadFriendOverview, 5000);
    return () => window.clearInterval(interval);
  }, [section, loadFriendOverview]);

  async function searchPeople(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoadingSearch(true);
    try {
      const results = await apiRequest(`/api/users?query=${encodeURIComponent(query.trim())}`, { session });
      setPeople(results);
    } catch (requestError) {
      setPeople([]);
      setError(requestError.message);
    } finally {
      setLoadingSearch(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSavingProfile(true);
    try {
      const updatedProfile = await apiRequest("/api/me", {
        session,
        method: "PATCH",
        body: JSON.stringify({ displayName, bio, visibility }),
      });
      setProfile(updatedProfile);
      setNotice("Your profile was saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function sendFriendRequest(person) {
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/friends/requests", {
        session,
        method: "POST",
        body: JSON.stringify({ username: person.username }),
      });
      setNotice(`Friend request sent to ${person.username}.`);
      await loadFriendOverview();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateCallRelationship(call, action) {
    setError("");
    setNotice("");
    if (action === "block" && !window.confirm(`Block ${call.username}? StudyTalk will not match you with each other again.`)) {
      return;
    }
    try {
      await apiRequest(`/api/calls/logs/${call.id}/${action}`, { session, method: "POST" });
      setNotice(action === "friend" ? `Friend request sent to ${call.username}.` : action === "block"
        ? `${call.username} was blocked and cannot be matched with you again.`
        : `${call.username} was unblocked.`);
      await Promise.all([loadCallHistory(), loadFriendOverview()]);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("studytalk.sidebar", next ? "collapsed" : "expanded");
      return next;
    });
  }

  async function copyUsername() {
    try {
      await navigator.clipboard.writeText(profile.username);
      setCopiedUsername(true);
      window.setTimeout(() => setCopiedUsername(false), 1800);
    } catch {
      setError("Your browser blocked clipboard access. You can copy the username manually.");
    }
  }

  return (
    <main className={`st-workspace st-workspace-modern ${lightMode ? "light-mode" : ""} ${sidebarCollapsed ? "is-collapsed" : ""}`}>
      <aside className="st-workspace-sidebar">
        <a className="st-brand" href="#workspace" aria-label="StudyTalk workspace">
          <span className="st-brand-mark"><GraduationCap size={20} /></span><span className="st-brand-name">Study<span>Talk</span></span>
        </a>
        <button className="st-sidebar-collapse" type="button" onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed}>
          {sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
        <span className="st-workspace-label">YOUR WORKSPACE</span>
        <nav className="st-workspace-nav" aria-label="Workspace navigation">
          {sections.map((item) => {
            const SectionIcon = sectionIcons[item];
            return (
              <button type="button" className={section === item ? "active" : ""} key={item}
                title={sidebarCollapsed ? item : undefined}
                onClick={() => { setSection(item); setError(""); setNotice(""); }}>
                <span aria-hidden="true"><SectionIcon size={18} /></span><span className="st-nav-label">{item}</span>
              </button>
            );
          })}
        </nav>
        <div className="st-workspace-sidebar-bottom">
          <span className="st-sidebar-account"><span className="st-sidebar-avatar">{(profile.displayName || profile.username).slice(0, 1).toUpperCase()}</span><span><b>{profile.displayName || profile.username}</b><small>{profile.username}</small></span></span>
          <button className="st-workspace-link" type="button" onClick={onThemeToggle} title={lightMode ? "Switch to dark theme" : "Switch to light theme"}>
            {lightMode ? <Moon size={16} /> : <Sun size={16} />}<span>{lightMode ? "Dark theme" : "Light theme"}</span>
          </button>
          <button className="st-workspace-link" type="button" onClick={onSignOut}><LogOut size={16} /><span>Sign out</span></button>
        </div>
      </aside>

      <section className="st-workspace-main">
        <header className="st-workspace-header">
          <div>
            <span className="st-section-kicker">STUDYTALK / {section.toUpperCase()}</span>
            <h1>{section === "Overview" ? `Welcome, ${profile.displayName || profile.username}` : section}</h1>
            {section === "Calls" && <p className="st-workspace-header-subtitle">Connect with students, wherever you study.</p>}
          </div>
          <div className="st-workspace-header-actions">
            <button className="st-mobile-more-button" type="button"
              aria-label="Open more navigation" aria-expanded={moreMenuOpen}
              onClick={() => setMoreMenuOpen((open) => !open)}>
              <MoreHorizontal size={19} />
            </button>
            {moreMenuOpen && (
              <div className="st-mobile-more-menu" role="menu" aria-label="More workspace sections">
                {[
                  ["Friends", UsersRound],
                  ["Groups", UsersRound],
                  ["Calls", Phone],
                ].map(([name, MenuIcon]) => (
                  <button type="button" role="menuitem" key={name} onClick={() => {
                    setSection(name);
                    setMoreMenuOpen(false);
                    setError("");
                    setNotice("");
                  }}>
                    <MenuIcon size={16} /><span>{name}</span>
                  </button>
                ))}
              </div>
            )}
            <span className="st-private-badge"><ShieldCheck size={15} /> <span /> Private account</span>
          </div>
        </header>

        {error && <div className="st-workspace-alert" role="alert">{error}</div>}
        {notice && <div className="st-workspace-notice" role="status">{notice}</div>}

        {section === "Overview" && (
          <>
            <article className="st-profile-card">
              <div className="st-profile-avatar">{(profile.displayName || profile.username).slice(0, 1).toUpperCase()}</div>
              <div>
                <span className="st-workspace-label">YOUR GENERATED USERNAME</span>
                <h2>{profile.username}</h2>
                <p>Your email address is private and is not shown to other students.</p>
              </div>
              <button type="button" className="st-button st-button-secondary" onClick={() => setSection("Profile")}><Settings size={16} /> Edit profile</button>
            </article>
            <div className="st-workspace-section-heading">
              <div><span className="st-section-kicker">BUILDING YOUR STUDY SPACE</span><h2>Workspace features</h2></div>
            </div>
            <div className="st-workspace-feature-grid">
              {overviewFeatures.map(({ icon: FeatureIcon, title, description, section: featureSection }) => (
                featureSection ? (
                  <button className="st-workspace-feature st-workspace-feature-button" key={title} type="button"
                    onClick={() => setSection(featureSection)}>
                    <span className="st-workspace-feature-icon"><FeatureIcon size={21} /></span>
                    <h3>{title}</h3><p>{description}</p>
                    <small>OPEN {title.toUpperCase()} <ArrowRight size={13} /></small>
                  </button>
                ) : (
                <article className="st-workspace-feature" key={title}>
                  <span className="st-workspace-feature-icon"><FeatureIcon size={21} /></span>
                  <h3>{title}</h3><p>{description}</p><small>NOT AVAILABLE YET</small>
                </article>
                )
              ))}
            </div>
          </>
        )}

        {section === "People" && (
          <section className="st-workspace-panel">
            <span className="st-section-kicker">FIND STUDENTS PRIVATELY</span>
            <h2>Search by generated username</h2>
            <p>Search uses student usernames only. Email addresses are never searchable or returned. Send a request to connect; students must accept before you can chat.</p>
            <form className="st-people-search" onSubmit={searchPeople}>
              <label className="st-people-search-field">
                <Search size={16} />
                <input aria-label="Student username prefix" value={query} onChange={(event) => setQuery(event.target.value)}
                  placeholder="Enter at least 3 username characters" minLength="3" maxLength="20" required />
              </label>
              <button className="st-button st-button-primary" type="submit" disabled={loadingSearch}>
                {loadingSearch ? "Searching..." : "Search"}
              </button>
            </form>
            {people.length > 0 ? (
              <ul className="st-people-results">
                {people.map((person) => (
                  <li key={person.username}>
                    <span className="st-profile-avatar">{person.username.slice(0, 1)}</span>
                    <span><b>{person.username}</b><small>{person.displayName || "Student"}</small></span>
                    <PersonRelationshipAction person={person} overview={friendOverview}
                      onAdd={() => void sendFriendRequest(person)}
                      onChat={() => { setSelectedChatUsername(person.username); setSection("Chats"); }}
                      onFriends={() => setSection("Friends")} />
                  </li>
                ))}
              </ul>
            ) : query && !loadingSearch && !error ? (
              <p className="st-workspace-empty">No students found for that username prefix.</p>
            ) : null}
            <p className="st-workspace-note">Friend requests must be accepted before messages or attachments can be exchanged.</p>
          </section>
        )}

        {section === "Friends" && (
          <FriendSection session={session} overview={friendOverview} onRefresh={loadFriendOverview}
            onOpenChat={(username) => { setSelectedChatUsername(username); setSection("Chats"); }}
            onError={setError} onNotice={setNotice} />
        )}

        {section === "Chats" && (
          <ChatSection session={session} friends={friendOverview.friends}
            selectedUsername={selectedChatUsername} onSelectFriend={setSelectedChatUsername} />
        )}

        {section === "Groups" && (
          <GroupSection session={session} friends={friendOverview.friends} />
        )}

        {section === "Profile" && (
          <div className="st-profile-settings">
            <section className="st-profile-identity-card">
              <div className="st-profile-identity-avatar">{(profile.displayName || profile.username).slice(0, 1).toUpperCase()}</div>
              <div className="st-profile-identity-copy">
                <span className="st-section-kicker">YOUR STUDENT PROFILE</span>
                <h2>{profile.displayName || profile.username}</h2>
                <div className="st-profile-username-row">
                  <span>{profile.username}</span>
                  <button type="button" onClick={() => void copyUsername()}
                    aria-label="Copy generated username">
                    {copiedUsername ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                  </button>
                </div>
              </div>
              <span className="st-profile-private-badge"><ShieldCheck size={15} /> Private account</span>
            </section>

            {loadingProfile ? (
              <section className="st-workspace-panel st-profile-loading" role="status">Loading your profile…</section>
            ) : (
              <div className="st-profile-settings-grid">
                <section className="st-workspace-panel st-profile-edit-card">
                  <div className="st-profile-settings-heading">
                    <span className="st-profile-settings-icon"><UserCircle size={19} /></span>
                    <div><span className="st-section-kicker">PROFILE DETAILS</span><h2>Edit profile</h2></div>
                  </div>
                  <form className="st-profile-form" onSubmit={saveProfile}>
                    <label>Generated username
                      <input value={profile.username} readOnly />
                    </label>
                    <label>Display name
                      <input value={displayName} maxLength="80" required
                        onChange={(event) => setDisplayName(event.target.value)} />
                    </label>
                    <label>Bio
                      <textarea value={bio} maxLength="500" rows="5"
                        onChange={(event) => setBio(event.target.value)} placeholder="Share a little about your studies..." />
                    </label>
                    <label>Profile visibility
                      <select value={visibility} onChange={(event) => setVisibility(event.target.value)}>
                        <option value="USERNAME">Username only</option>
                        <option value="PUBLIC">Display name and bio visible</option>
                      </select>
                    </label>
                    <div className="st-profile-visibility-note">
                      <ShieldCheck size={16} />
                      <span>{visibility === "PUBLIC"
                        ? "Your display name and bio can be shown in username search."
                        : "Only your generated username is shown in search; email stays private."}</span>
                    </div>
                    <button className="st-button st-button-primary" type="submit" disabled={savingProfile}>
                      {savingProfile ? "Saving..." : "Save profile"}
                    </button>
                  </form>
                </section>

                <section className="st-workspace-panel st-profile-preferences-card">
                  <div className="st-profile-settings-heading">
                    <span className="st-profile-settings-icon"><Palette size={19} /></span>
                    <div><span className="st-section-kicker">APPEARANCE</span><h2>Theme preference</h2></div>
                  </div>
                  <div className="st-theme-options" role="radiogroup" aria-label="Theme preference">
                    {[
                      ["system", "System", Monitor],
                      ["light", "Light", Sun],
                      ["dark", "Dark", Moon],
                    ].map(([value, label, ThemeIcon]) => (
                      <button type="button" role="radio" aria-checked={(themeMode || "system") === value}
                        className={(themeMode || "system") === value ? "active" : ""}
                        key={value} onClick={() => onThemeModeChange?.(value)}>
                        <ThemeIcon size={17} /><span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="st-profile-setting-note">The System option follows your device appearance automatically.</p>

                  <div className="st-profile-preference-divider" />

                  <div className="st-profile-setting-row">
                    <span className="st-profile-settings-icon"><ShieldCheck size={18} /></span>
                    <div>
                      <b>Private identity</b>
                      <small>Email addresses are never shown in profiles or search results.</small>
                    </div>
                  </div>
                  <div className="st-profile-setting-row">
                    <span className="st-profile-settings-icon"><UserRoundSearch size={18} /></span>
                    <div>
                      <b>Username discovery</b>
                      <small>{visibility === "PUBLIC" ? "Your display name and bio are visible in public profile search." : "Student discovery uses your generated username."}</small>
                    </div>
                  </div>
                </section>
              </div>
            )}
          </div>
        )}

        {section === "Calls" && (
          <>
            <CallPanel session={session} />
            <section className="st-call-history">
              <div className="st-workspace-section-heading">
                <div><span className="st-section-kicker">YOUR PRIVATE ACTIVITY</span><h2>Call log</h2></div>
                <button className="st-call-history-refresh" type="button" onClick={() => void loadCallHistory(true)} disabled={callHistoryLoading}>
                  <CallHistoryRefreshIcon />{callHistoryLoading ? "Refreshing…" : "Refresh"}
                </button>
              </div>
              {callHistoryLoading ? (
                <p className="st-workspace-panel st-workspace-empty" role="status">Loading your call history…</p>
              ) : callHistoryError ? (
                <div className="st-workspace-panel st-call-history-error" role="alert">
                  <p>{callHistoryError}</p>
                  <button className="st-button st-button-secondary" type="button" onClick={() => void loadCallHistory(true)}>Try again</button>
                </div>
              ) : callHistory.length === 0 ? (
                <div className="st-workspace-panel st-call-history-empty">
                  <span className="st-call-history-empty-icon"><CallHistoryIcon /></span>
                  <b>No calls yet</b>
                  <p>Completed study calls will appear here. Start a random match to meet a study partner.</p>
                </div>
              ) : (
                <ul className="st-call-history-list">
                  {callHistory.map((call) => (
                    <li className="st-call-history-item" key={call.id}>
                      <div className="st-call-history-person">
                        <span className="st-profile-avatar">{call.username.slice(0, 1)}</span>
                        <div>
                          <b>{call.username}</b>
                          <small><CallHistoryIcon />{new Date(call.startedAt).toLocaleString()}</small>
                          <small><CallDurationIcon />{formatCallDuration(call.durationSeconds)} <span className="st-call-history-separator">·</span> {call.endedBy === profile.username ? "You ended the call" : "Call ended"}</small>
                        </div>
                      </div>
                      <div className="st-call-history-actions">
                        {call.blockedByMe ? (
                          <button className="st-button st-button-secondary" type="button"
                            onClick={() => void updateCallRelationship(call, "unblock")}>Unblock</button>
                        ) : (
                          <>
                            <button className="st-button st-button-secondary" type="button"
                              disabled={call.friend || call.friendRequestStatus === "SENT"}
                              onClick={() => call.friendRequestStatus === "RECEIVED"
                                ? setSection("Friends") : void updateCallRelationship(call, "friend")}>
                              {call.friend ? "Friend" : call.friendRequestStatus === "SENT" ? "Request pending"
                                : call.friendRequestStatus === "RECEIVED" ? "Respond in Friends" : "Add friend"}
                            </button>
                            <button className="st-button st-call-end" type="button"
                              onClick={() => void updateCallRelationship(call, "block")}>Block</button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </section>
      <nav className="st-mobile-bottom-nav" aria-label="Mobile workspace navigation">
        {[
          ["Overview", "Home", Home],
          ["People", "Explore", Compass],
          ["Groups", "Create", Plus],
          ["Chats", "Chats", MessageCircle],
          ["Profile", "Profile", UserCircle],
        ].map(([target, label, NavIcon]) => (
          <button type="button" key={target}
            className={section === target ? "active" : ""}
            aria-current={section === target ? "page" : undefined}
            onClick={() => {
              setSection(target);
              setMoreMenuOpen(false);
              setError("");
              setNotice("");
            }}>
            <NavIcon size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}

function formatCallDuration(seconds) {
  const total = Math.max(0, seconds || 0);
  const minutes = Math.floor(total / 60);
  const remainingSeconds = total % 60;
  return minutes ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
}

function CallHistoryIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.9a2 2 0 0 1-.6 1.7L7.7 9.6a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.7-.6l2.9.5a2 2 0 0 1 1.7 2Z" /></svg>;
}

function CallDurationIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
}

function CallHistoryRefreshIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" /></svg>;
}

function PersonRelationshipAction({ person, overview, onAdd, onChat, onFriends }) {
  const friend = overview.friends.some((entry) => entry.username === person.username);
  const outgoing = overview.outgoingRequests.some((entry) => entry.username === person.username);
  const incoming = overview.incomingRequests.some((entry) => entry.username === person.username);
  const blocked = overview.blockedUsers.includes(person.username);

  if (friend) {
    return <button className="st-button st-button-secondary" type="button" onClick={onChat}><MessageCircle size={15} /> Chat</button>;
  }
  if (incoming) {
    return <button className="st-button st-button-secondary" type="button" onClick={onFriends}><UserRoundSearch size={15} /> Review request</button>;
  }
  return (
    <button className="st-button st-button-secondary" type="button" disabled={outgoing || blocked}
      onClick={onAdd}>{blocked ? "Blocked" : outgoing ? "Request sent" : <><UserPlus size={15} /> Add friend</>}</button>
  );
}
