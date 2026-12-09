import { useEffect, useRef, useState } from "react";
import {
  Download,
  FileAudio,
  FileImage,
  FileText,
  Image,
  RefreshCw,
  Search,
  ShieldCheck,
  Video,
  X,
} from "lucide-react";
import { apiBlob, apiRequest } from "./api.js";
import MessageComposer from "./MessageComposer.jsx";

export default function ChatSection({ session, friends, selectedUsername, onSelectFriend }) {
  const [messages, setMessages] = useState([]);
  const [contactQuery, setContactQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);
  const activeUsername = friends.some((friend) => friend.username === selectedUsername)
    ? selectedUsername : friends[0]?.username || "";
  const filteredFriends = friends.filter((friend) =>
    friend.username.toLowerCase().includes(contactQuery.trim().toLowerCase()));

  useEffect(() => {
    if (activeUsername !== selectedUsername) onSelectFriend(activeUsername);
  }, [activeUsername, onSelectFriend, selectedUsername]);

  useEffect(() => {
    if (!activeUsername) {
      setMessages([]);
      return undefined;
    }
    let active = true;
    const loadMessages = async () => {
      try {
        const history = await apiRequest(`/api/chat/${encodeURIComponent(activeUsername)}/messages`, { session });
        if (active) {
          setMessages(history);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void loadMessages();
    const interval = window.setInterval(loadMessages, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeUsername, session]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text, file) {
    if (!activeUsername) return false;
    setError("");
    setSending(true);
    const formData = new FormData();
    if (text) formData.append("text", text);
    if (file) formData.append("file", file);
    try {
      await apiRequest(`/api/chat/${encodeURIComponent(activeUsername)}/messages`, {
        session,
        method: "POST",
        body: formData,
      });
      setMessages(await apiRequest(`/api/chat/${encodeURIComponent(activeUsername)}/messages`, { session }));
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="st-chat-workspace" aria-label="Private chats">
      <aside className="st-chat-contacts">
        <div className="st-chat-contacts-heading"><span className="st-section-kicker">PRIVATE MESSAGES</span><h2>Chats</h2></div>
        {friends.length > 0 && (
          <label className="st-chat-contact-search">
            <Search size={15} />
            <input type="search" value={contactQuery} onChange={(event) => setContactQuery(event.target.value)}
              placeholder="Search conversations" aria-label="Search conversations" />
            {contactQuery && <button type="button" onClick={() => setContactQuery("")} aria-label="Clear conversation search"><X size={14} /></button>}
          </label>
        )}
        {friends.length === 0 ? (
          <p className="st-workspace-empty">Accept a friend request to start a private chat.</p>
        ) : filteredFriends.length === 0 ? (
          <p className="st-workspace-empty">No conversations match your search.</p>
        ) : filteredFriends.map((friend) => (
          <button key={friend.username} type="button"
            className={`st-chat-contact ${activeUsername === friend.username ? "active" : ""}`}
            onClick={() => onSelectFriend(friend.username)}>
            <span className="st-profile-avatar">{friend.username.slice(0, 1)}</span>
            <span><b>{friend.username}</b><small>Private conversation</small></span>
          </button>
        ))}
      </aside>

      <div className="st-chat-conversation">
        {!activeUsername ? (
          <div className="st-chat-placeholder">
            <span className="st-profile-avatar">✉</span>
            <h2>Your private chats</h2>
            <p>Become friends to exchange messages, photos, documents, voice notes, and videos.</p>
          </div>
        ) : (
          <>
            <header className="st-chat-conversation-header">
              <span className="st-profile-avatar">{activeUsername.slice(0, 1)}</span>
              <span className="st-chat-conversation-title"><b>{activeUsername}</b><small><ShieldCheck size={12} /> Friends-only conversation</small></span>
            </header>
            {error && <p className="st-chat-error" role="alert">{error}</p>}
            <div className="st-chat-messages" aria-live="polite">
              {loading && messages.length === 0 ? <p className="st-workspace-empty">Loading messages...</p> : null}
              {!loading && messages.length === 0 ? <p className="st-workspace-empty">Say hello to start your conversation.</p> : null}
              {messages.map((message) => (
                <article key={message.id} className={`st-chat-message ${message.senderUsername === session.student.username ? "sent" : "received"}`}>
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
  );
}

export function ChatAttachment({ session, message }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  async function loadAttachment() {
    setLoading(true);
    setError("");
    try {
      const blob = await apiBlob(`/api/chat/messages/${message.id}/attachment`, { session });
      setUrl(URL.createObjectURL(blob));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  if (error) {
    return (
      <div className="st-chat-attachment-error" role="alert">
        <p>{error}</p>
        <button type="button" className="st-workspace-link" onClick={() => void loadAttachment()}><RefreshCw size={13} /> Try again</button>
      </div>
    );
  }
  const type = message.attachmentContentType || "";
  if (!url) {
    const AttachmentIcon = type.startsWith("image/") ? Image : type.startsWith("audio/") ? FileAudio
      : type.startsWith("video/") ? Video : type === "application/pdf" || type === "text/plain" ? FileText : Download;
    const action = type.startsWith("image/") ? "View image" : type.startsWith("audio/") ? "Play audio"
      : type.startsWith("video/") ? "Play video" : "Load file";
    return (
      <button className="st-chat-attachment-load" type="button" disabled={loading} onClick={() => void loadAttachment()}>
        {loading ? <><RefreshCw size={14} /> Loading...</> : <><AttachmentIcon size={15} /><span><b>{action}</b><small>{message.attachmentName} · {formatBytes(message.attachmentSize)}</small></span></>}
      </button>
    );
  }

  return (
    <div className="st-chat-attachment">
      {type.startsWith("image/") ? <img src={url} alt={message.attachmentName} loading="lazy" /> : null}
      {type.startsWith("audio/") ? <audio controls src={url}>{message.attachmentName}</audio> : null}
      {type.startsWith("video/") ? <video controls preload="metadata" src={url}>{message.attachmentName}</video> : null}
      <a href={url} download={message.attachmentName}><Download size={14} /> {message.attachmentName} · {formatBytes(message.attachmentSize)}</a>
    </div>
  );
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
