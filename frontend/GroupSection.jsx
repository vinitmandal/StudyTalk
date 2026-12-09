import { useCallback, useEffect, useRef, useState } from "react";
import { Crown, LogOut, Plus, Search, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { apiRequest } from "./api.js";
import { ChatAttachment } from "./ChatSection.jsx";
import MessageComposer from "./MessageComposer.jsx";

export default function GroupSection({ session, friends }) {
  const [groups, setGroups] = useState([]);
  const [groupQuery, setGroupQuery] = useState("");
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [selectedFriends, setSelectedFriends] = useState([]);
  const [additionalFriends, setAdditionalFriends] = useState([]);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const messagesEndRef = useRef(null);
  const activeGroup = groups.find((group) => group.id === activeGroupId) || groups[0] || null;
  const filteredGroups = groups.filter((group) =>
    group.name.toLowerCase().includes(groupQuery.trim().toLowerCase()));

  const loadGroups = useCallback(async () => {
    try {
      const currentGroups = await apiRequest("/api/groups", { session });
      setGroups(currentGroups);
      setActiveGroupId((current) => currentGroups.some((group) => group.id === current)
        ? current : currentGroups[0]?.id || null);
      setError("");
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void loadGroups();
    const interval = window.setInterval(loadGroups, 10000);
    return () => window.clearInterval(interval);
  }, [loadGroups]);

  useEffect(() => {
    if (!activeGroup) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    const loadMessages = async () => {
      try {
        const history = await apiRequest(`/api/chat/groups/${activeGroup.id}/messages`, { session });
        if (active) {
          setMessages(history);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      }
    };
    void loadMessages();
    const interval = window.setInterval(loadMessages, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeGroup?.id, session]);

  useEffect(() => {
    setAdditionalFriends([]);
    setMemberSearch("");
    setShowAddMembers(false);
  }, [activeGroup?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function createGroup(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!groupName.trim()) {
      setError("Enter a group name.");
      return;
    }
    if (friends.length === 0) {
      setError("Accept a friend request before creating a group.");
      return;
    }
    if (selectedFriends.length === 0) {
      setError("Select at least one accepted friend to add to the group.");
      return;
    }
    setCreating(true);
    try {
      const group = await apiRequest("/api/groups", {
        session,
        method: "POST",
        body: JSON.stringify({ name: groupName.trim(), members: selectedFriends }),
      });
      setGroupName("");
      setSelectedFriends([]);
      setShowCreate(false);
      await loadGroups();
      setActiveGroupId(group.id);
      setNotice(`Group "${group.name}" created.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCreating(false);
    }
  }

  async function addMembers(event) {
    event.preventDefault();
    if (!activeGroup || !additionalFriends.length) return;
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/groups/${activeGroup.id}/members`, {
        session,
        method: "POST",
        body: JSON.stringify({ members: additionalFriends }),
      });
      setAdditionalFriends([]);
      setMemberSearch("");
      setShowAddMembers(false);
      await loadGroups();
      setNotice("Friends added to the group.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function leaveGroup() {
    if (!activeGroup || activeGroup.ownerUsername === session.student.username) return;
    if (!window.confirm(`Leave "${activeGroup.name}"? You will no longer see its messages.`)) return;
    setError("");
    try {
      await apiRequest(`/api/groups/${activeGroup.id}/members/me`, { session, method: "DELETE" });
      setNotice(`You left "${activeGroup.name}".`);
      setActiveGroupId(null);
      await loadGroups();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function sendMessage(text, file) {
    if (!activeGroup) return false;
    setError("");
    setSending(true);
    const formData = new FormData();
    if (text) formData.append("text", text);
    if (file) formData.append("file", file);
    try {
      await apiRequest(`/api/chat/groups/${activeGroup.id}/messages`, {
        session,
        method: "POST",
        body: formData,
      });
      setMessages(await apiRequest(`/api/chat/groups/${activeGroup.id}/messages`, { session }));
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setSending(false);
    }
  }

  function toggleSelection(username, current, update) {
    update(current.includes(username)
      ? current.filter((entry) => entry !== username)
      : [...current, username]);
  }

  const addableFriends = activeGroup
    ? friends.filter((friend) => !activeGroup.members.includes(friend.username))
    : [];
  const filteredAddableFriends = addableFriends.filter((friend) =>
    friend.username.toLowerCase().includes(memberSearch.trim().toLowerCase()));
  const remainingMemberSlots = activeGroup ? Math.max(0, 50 - activeGroup.members.length) : 0;

  return (
    <div className="st-groups-page">
      {error && <div className="st-workspace-alert" role="alert">{error}</div>}
      {notice && <div className="st-workspace-notice" role="status">{notice}</div>}
      <div className="st-groups-toolbar">
        <div><span className="st-section-kicker">STUDY TOGETHER</span><p>Create a private group with your accepted friends. Groups can include up to 50 students.</p></div>
        {groups.length > 0 && (
          <label className="st-group-search">
            <Search size={15} />
            <input type="search" value={groupQuery} onChange={(event) => setGroupQuery(event.target.value)}
              placeholder="Search groups" aria-label="Search groups" />
            {groupQuery && <button type="button" onClick={() => setGroupQuery("")} aria-label="Clear group search"><X size={14} /></button>}
          </label>
        )}
        <button className="st-button st-button-primary" type="button" onClick={() => setShowCreate(!showCreate)}>
          {showCreate ? <><X size={15} /> Cancel</> : <><Plus size={16} /> Create group</>}
        </button>
      </div>

      {showCreate && (
        <form className="st-group-create st-workspace-panel" onSubmit={(event) => void createGroup(event)}>
          <label>Group name
            <input maxLength="60" required value={groupName} onChange={(event) => setGroupName(event.target.value)}
              placeholder="e.g. Biology exam prep" />
          </label>
          <fieldset>
            <legend>Choose friends to add</legend>
            {friends.length === 0 ? <p className="st-workspace-empty">Accept friend requests before creating a group.</p> : (
              <div className="st-group-friend-options">
                {friends.map((friend) => (
                  <label key={friend.username}>
                    <input type="checkbox" checked={selectedFriends.includes(friend.username)}
                      onChange={() => toggleSelection(friend.username, selectedFriends, setSelectedFriends)} />
                    <span>{friend.username}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
          {friends.length === 0 && <p className="st-workspace-empty">Accept a friend request before creating a group.</p>}
          {friends.length > 0 && selectedFriends.length === 0 && (
            <p className="st-workspace-empty">Select at least one accepted friend to continue.</p>
          )}
          <button className="st-button st-button-primary" type="submit" disabled={creating}>
            {creating ? "Creating group..." : "Create private group"}
          </button>
        </form>
      )}

      <section className="st-group-chat-layout" aria-label="Group chats">
        <aside className="st-chat-contacts st-group-list">
          <div className="st-chat-contacts-heading"><span className="st-section-kicker">YOUR GROUPS</span><h2>Groups</h2></div>
          {loading && groups.length === 0 ? <p className="st-workspace-empty">Loading your groups...</p> : null}
          {!loading && groups.length === 0 ? <p className="st-workspace-empty">Create a group to study together.</p> : null}
          {!loading && groups.length > 0 && filteredGroups.length === 0 ? <p className="st-workspace-empty">No groups match your search.</p> : null}
          {filteredGroups.map((group) => (
            <button type="button" key={group.id}
              className={`st-chat-contact ${activeGroup?.id === group.id ? "active" : ""}`}
              onClick={() => setActiveGroupId(group.id)}>
              <span className="st-profile-avatar st-group-avatar"><Users size={18} /></span>
              <span><b>{group.name}</b><small>{group.members.length} {group.members.length === 1 ? "member" : "members"} · {group.ownerUsername === session.student.username ? "You own this group" : "Member"}</small></span>
            </button>
          ))}
        </aside>

        <div className="st-chat-conversation">
          {!activeGroup ? (
            <div className="st-chat-placeholder">
              <span className="st-profile-avatar st-group-avatar"><Users size={22} /></span>
              <h2>Group study chats</h2>
              <p>Create a group and add friends to share messages, emoji, GIFs, photos, documents, audio, and video.</p>
            </div>
          ) : (
            <>
              <header className="st-chat-conversation-header st-group-header">
                <span className="st-profile-avatar st-group-avatar"><Users size={19} /></span>
                <span className="st-group-title"><b>{activeGroup.name}</b><small><ShieldCheck size={12} /> {activeGroup.members.length} members · Created by {activeGroup.ownerUsername}</small></span>
                {activeGroup.ownerUsername === session.student.username && addableFriends.length > 0 ? (
                  <button className="st-button st-button-secondary st-group-leave" type="button"
                    onClick={() => setShowAddMembers((visible) => !visible)}
                    aria-expanded={showAddMembers}>
                    {showAddMembers ? <><X size={15} /> Cancel</> : <><UserPlus size={15} /> Add members</>}
                  </button>
                ) : activeGroup.ownerUsername !== session.student.username ? (
                  <button className="st-button st-button-secondary st-group-leave" type="button" onClick={() => void leaveGroup()}><LogOut size={15} /> Leave</button>
                ) : null}
              </header>
              {showAddMembers && activeGroup.ownerUsername === session.student.username && (
                <form className="st-group-member-picker" onSubmit={(event) => void addMembers(event)}>
                  <div className="st-group-picker-heading">
                    <b>Add friends to {activeGroup.name}</b>
                    <span>{additionalFriends.length} selected · {remainingMemberSlots} spaces left</span>
                  </div>
                  <input type="search" aria-label="Search friends to add" placeholder="Search friends..."
                    value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} />
                  {filteredAddableFriends.length === 0 ? (
                    <p className="st-workspace-empty">No friends match that search.</p>
                  ) : (
                    <div className="st-group-friend-options">
                      {filteredAddableFriends.map((friend) => {
                        const selected = additionalFriends.includes(friend.username);
                        return (
                          <label key={friend.username}>
                            <input type="checkbox" checked={selected}
                              disabled={!selected && (remainingMemberSlots === 0 || additionalFriends.length >= remainingMemberSlots)}
                              onChange={() => toggleSelection(friend.username, additionalFriends, setAdditionalFriends)} />
                            <span>{friend.username}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <button className="st-button st-button-primary" type="submit"
                    disabled={additionalFriends.length === 0 || remainingMemberSlots === 0}>
                    Add {additionalFriends.length || ""} {additionalFriends.length === 1 ? "member" : "members"}
                  </button>
                </form>
              )}
              <div className="st-group-members" aria-label="Group members">
                {activeGroup.members.map((username) => (
                  <span key={username} className={username === activeGroup.ownerUsername ? "owner" : ""}>
                    {username === activeGroup.ownerUsername && <Crown size={12} />}
                    {username}{username === activeGroup.ownerUsername ? " · admin" : ""}
                  </span>
                ))}
              </div>
              {error && <p className="st-chat-error" role="alert">{error}</p>}
              <div className="st-chat-messages" aria-live="polite">
                {messages.length === 0 ? <p className="st-workspace-empty">Say hello to your group.</p> : null}
                {messages.map((message) => (
                  <article key={message.id}
                    className={`st-chat-message ${message.senderUsername === session.student.username ? "sent" : "received"}`}>
                    {message.senderUsername !== session.student.username && <b className="st-group-message-author">{message.senderUsername}</b>}
                    {message.text && <p>{message.text}</p>}
                    {message.attachmentName && <ChatAttachment session={session} message={message} />}
                    <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
                  </article>
                ))}
                <div ref={messagesEndRef} />
              </div>
              <MessageComposer onSend={sendMessage} sending={sending} onError={setError} />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
