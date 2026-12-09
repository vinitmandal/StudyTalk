import { apiRequest } from "./api.js";
import { Check, Clock3, MessageCircle, ShieldCheck, ShieldOff, X } from "lucide-react";

export default function FriendSection({ session, overview, onRefresh, onOpenChat, onError, onNotice }) {
  async function respond(request, action) {
    onError("");
    onNotice("");
    try {
      await apiRequest(`/api/friends/requests/${request.id}/${action}`, { session, method: "POST" });
      if (await onRefresh()) {
        onNotice(action === "accept" ? `You and ${request.username} are now friends.` : `Friend request from ${request.username} was declined.`);
      }
    } catch (error) {
      onError(error.message);
    }
  }

  async function block(username) {
    onError("");
    onNotice("");
    if (!window.confirm(`Block ${username}? This removes the friendship and prevents friend requests, chats, and calls between you.`)) return;
    try {
      await apiRequest(`/api/friends/${encodeURIComponent(username)}/block`, { session, method: "POST" });
      if (await onRefresh()) onNotice(`${username} was blocked.`);
    } catch (error) {
      onError(error.message);
    }
  }

  async function unblock(username) {
    onError("");
    onNotice("");
    try {
      await apiRequest(`/api/friends/${encodeURIComponent(username)}/unblock`, { session, method: "POST" });
      if (await onRefresh()) onNotice(`${username} was unblocked.`);
    } catch (error) {
      onError(error.message);
    }
  }

  return (
    <div className="st-social-page">
      <section className="st-social-panel">
        <div className="st-workspace-section-heading">
          <div><span className="st-section-kicker">FRIEND REQUESTS</span><h2>Requests for you</h2></div>
        </div>
        {overview.incomingRequests.length === 0 ? (
          <p className="st-workspace-empty">New friend requests will appear here.</p>
        ) : (
          <ul className="st-social-list">
            {overview.incomingRequests.map((request) => (
              <li key={request.id}>
                <span className="st-profile-avatar">{request.username.slice(0, 1)}</span>
                <span className="st-social-person"><b>{request.username}</b><small>Wants to connect with you</small></span>
                <span className="st-social-actions">
                  <button className="st-button st-button-primary" type="button" onClick={() => void respond(request, "accept")}><Check size={15} /> Accept</button>
                  <button className="st-social-reject" type="button" onClick={() => void respond(request, "reject")}><X size={15} /> Reject</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="st-social-panel">
        <div className="st-workspace-section-heading">
          <div><span className="st-section-kicker">YOUR STUDY CIRCLE</span><h2>Friends</h2></div>
        </div>
        {overview.friends.length === 0 ? (
          <p className="st-workspace-empty">Accept a request or find students to start building your friends list.</p>
        ) : (
          <ul className="st-social-list">
            {overview.friends.map((friend) => (
              <li key={friend.username}>
                <span className="st-profile-avatar">{friend.username.slice(0, 1)}</span>
                <span className="st-social-person"><b>{friend.username}</b><small>Friends since {new Date(friend.friendsSince).toLocaleDateString()}</small></span>
                <span className="st-social-actions">
                  <button className="st-button st-button-primary" type="button" onClick={() => onOpenChat(friend.username)}><MessageCircle size={15} /> Message</button>
                  <button className="st-button st-call-end" type="button" onClick={() => void block(friend.username)}><ShieldOff size={15} /> Block</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="st-social-panel">
        <div className="st-workspace-section-heading">
          <div><span className="st-section-kicker">WAITING FOR A RESPONSE</span><h2>Sent requests</h2></div>
        </div>
        {overview.outgoingRequests.length === 0 ? (
          <p className="st-workspace-empty">Friend requests you send will appear here.</p>
        ) : (
          <ul className="st-social-list">
            {overview.outgoingRequests.map((request) => (
              <li key={request.id}>
                <span className="st-profile-avatar">{request.username.slice(0, 1)}</span>
                <span className="st-social-person"><b>{request.username}</b><small><Clock3 size={12} /> Request pending</small></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="st-social-panel">
        <div className="st-workspace-section-heading">
          <div><span className="st-section-kicker">PRIVACY CONTROLS</span><h2>Blocked students</h2></div>
        </div>
        {overview.blockedUsers.length === 0 ? (
          <p className="st-workspace-empty">You have not blocked anyone.</p>
        ) : (
          <ul className="st-social-list">
            {overview.blockedUsers.map((username) => (
              <li key={username}>
                <span className="st-profile-avatar">{username.slice(0, 1)}</span>
                <span className="st-social-person"><b>{username}</b><small><ShieldCheck size={12} /> Cannot request, chat, or call you</small></span>
                <button className="st-button st-button-secondary" type="button" onClick={() => void unblock(username)}><ShieldOff size={15} /> Unblock</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
