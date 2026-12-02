import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import CallPanel from "./CallPanel.jsx";
import ChatSection from "./ChatSection.jsx";
import FriendSection from "./FriendSection.jsx";
import GroupSection from "./GroupSection.jsx";

const sections = ["Overview", "People", "Friends", "Chats", "Groups", "Calls", "Profile"];

export default function Dashboard({ session, lightMode, onThemeToggle, onSignOut }) {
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

  return (
    <main className={`st-workspace ${lightMode ? "light-mode" : ""}`}>
      <aside className="st-workspace-sidebar">
        <a className="st-brand" href="#workspace" aria-label="StudyTalk workspace">
          <span className="st-brand-mark">🎓</span><span>Study<span>Talk</span></span>
        </a>
        <span className="st-workspace-label">YOUR WORKSPACE</span>
        <nav className="st-workspace-nav" aria-label="Workspace navigation">
          {sections.map((item) => (
            <button type="button" className={section === item ? "active" : ""} key={item}
              onClick={() => { setSection(item); setError(""); setNotice(""); }}>
              <span aria-hidden="true">{item === "Overview" ? "⌂" : item === "People" ? "♧"
                : item === "Friends" ? "♡" : item === "Chats" ? "✉" : item === "Groups" ? "♧"
                  : item === "Calls" ? "☎" : "◉"}</span>{item}
            </button>
          ))}
        </nav>
        <div className="st-workspace-sidebar-bottom">
          <span className="st-account-name">{profile.username}</span>
          <button className="st-workspace-link" type="button" onClick={onThemeToggle}>
            {lightMode ? "Switch to dark theme" : "Switch to light theme"}
          </button>
          <button className="st-workspace-link" type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>

      <section className="st-workspace-main">
        <header className="st-workspace-header">
          <div>
            <span className="st-section-kicker">STUDYTALK / {section.toUpperCase()}</span>
            <h1>{section === "Overview" ? `Welcome, ${profile.displayName || profile.username}` : section}</h1>
            {section === "Calls" && <p className="st-workspace-header-subtitle">Connect with students, wherever you study.</p>}
          </div>
          <span className="st-private-badge"><span /> Private account</span>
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
              <button type="button" className="st-button st-button-secondary" onClick={() => setSection("Profile")}>Edit profile</button>
            </article>
            <div className="st-workspace-section-heading">
              <div><span className="st-section-kicker">BUILDING YOUR STUDY SPACE</span><h2>Workspace features</h2></div>
            </div>
            <div className="st-workspace-feature-grid">
              {[
                ["💬", "Conversations", "Chat privately with accepted friends. Send text, images, files, audio, and video.", true],
                ["👥", "Groups", "Create a private group with accepted friends and study together.", true],
                ["📚", "Study materials", "Uploads and sharing are not available yet."],
                ["📹", "Calls", "Random one-to-one matching is available. Both students must join the call queue.", true],
              ].map(([icon, title, description, available]) => (
                available ? (
                  <button className="st-workspace-feature st-workspace-feature-button" key={title} type="button"
                    onClick={() => setSection(title === "Calls" ? "Calls" : title === "Groups" ? "Groups" : "Chats")}>
                    <span>{icon}</span><h3>{title}</h3><p>{description}</p><small>{title === "Calls" ? "OPEN CALLS →" : title === "Groups" ? "OPEN GROUPS →" : "OPEN CHATS →"}</small>
                  </button>
                ) : (
                <article className="st-workspace-feature" key={title}>
                  <span>{icon}</span><h3>{title}</h3><p>{description}</p><small>NOT AVAILABLE YET</small>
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
              <input aria-label="Student username prefix" value={query} onChange={(event) => setQuery(event.target.value)}
                placeholder="Enter at least 3 username characters" minLength="3" maxLength="20" required />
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
          <section className="st-workspace-panel">
            <span className="st-section-kicker">ACCOUNT PROFILE</span>
            <h2>Manage your profile</h2>
            {loadingProfile ? <p>Loading your profile...</p> : (
              <form className="st-profile-form" onSubmit={saveProfile}>
                <label>Generated username<input value={profile.username} readOnly /></label>
                <label>Display name<input value={displayName} maxLength="80" required
                  onChange={(event) => setDisplayName(event.target.value)} /></label>
                <label>Bio<textarea value={bio} maxLength="500" rows="4"
                  onChange={(event) => setBio(event.target.value)} /></label>
                <label>Profile visibility
                  <select value={visibility} onChange={(event) => setVisibility(event.target.value)}>
                    <option value="USERNAME">Username only</option>
                    <option value="PUBLIC">Display name and bio visible</option>
                  </select>
                </label>
                <button className="st-button st-button-primary" type="submit" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save profile"}
                </button>
              </form>
            )}
          </section>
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
    return <button className="st-button st-button-secondary" type="button" onClick={onChat}>Chat</button>;
  }
  if (incoming) {
    return <button className="st-button st-button-secondary" type="button" onClick={onFriends}>Review request</button>;
  }
  return (
    <button className="st-button st-button-secondary" type="button" disabled={outgoing || blocked}
      onClick={onAdd}>{blocked ? "Blocked" : outgoing ? "Request sent" : "Add friend"}</button>
  );
}
