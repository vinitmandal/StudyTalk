import { useRef, useState } from "react";
import { Mic, Plus, Send, Smile, StopCircle, X } from "lucide-react";

const emojis = ["😀", "😂", "🥰", "😊", "😉", "😍", "🤔", "😭", "😎", "👍", "👏", "🙏", "❤️", "💯", "🎉", "🔥", "📚", "✨"];
const attachmentAccept = "image/jpeg,image/png,image/gif,image/webp,audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/webm,video/mp4,video/webm,video/quicktime,.pdf,.txt,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

export default function MessageComposer({ onSend, sending, onError }) {
  const [draft, setDraft] = useState("");
  const [pendingFile, setPendingFile] = useState(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const gifInputRef = useRef(null);

  function chooseFile(event, isGif) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const maximum = isGif || file.type === "image/gif" ? 20 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maximum) {
      onError(isGif || file.type === "image/gif"
        ? "GIF files must be 20 MB or smaller."
        : "Attachments must be 15 MB or smaller.");
      return;
    }
    if (isGif && file.type !== "image/gif") {
      onError("Choose a GIF image file.");
      return;
    }
    onError("");
    setPendingFile(file);
  }

  function insertEmoji(emoji) {
    const textarea = textareaRef.current;
    if (!textarea) {
      setDraft((current) => `${current}${emoji}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextDraft = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`;
    setDraft(nextDraft);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      textarea.focus();
      const position = start + emoji.length;
      textarea.setSelectionRange(position, position);
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (sending || (!draft.trim() && !pendingFile)) return;
    const sent = await onSend(draft.trim(), pendingFile);
    if (sent) {
      setDraft("");
      setPendingFile(null);
      setEmojiOpen(false);
    }
  }

  async function startRecording() {
    onError("");
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onError("Voice recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredType = ["audio/webm;codecs=opus", "audio/mp4"]
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined);
      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setRecording(false);
        onError("The voice note could not be recorded.");
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const type = recorder.mimeType || "audio/webm";
        const extension = type.includes("mp4") ? "m4a" : "webm";
        setPendingFile(new File([new Blob(chunks, { type })], `voice-note.${extension}`, { type }));
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      onError(error.message || "Microphone access was denied.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  return (
    <>
      {pendingFile && (
        <div className="st-chat-pending-file">
          <span>Attachment · {pendingFile.name}</span>
          <button type="button" className="st-workspace-link" onClick={() => setPendingFile(null)}><X size={14} /> Remove</button>
        </div>
      )}
      {emojiOpen && (
        <div className="st-emoji-picker" role="group" aria-label="Choose an emoji">
          {emojis.map((emoji) => (
            <button type="button" key={emoji} onClick={() => insertEmoji(emoji)} aria-label={`Insert ${emoji}`}>{emoji}</button>
          ))}
        </div>
      )}
      <form className="st-chat-composer" onSubmit={(event) => void submit(event)}>
        <button className="st-button st-button-secondary st-chat-tool" type="button"
          aria-label="Choose emoji" aria-expanded={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)}><Smile size={17} /></button>
        <label className="st-chat-attach" title="Attach image, audio, video, or document">
          <Plus size={18} />
          <input ref={fileInputRef} type="file" accept={attachmentAccept}
            onChange={(event) => chooseFile(event, false)} />
        </label>
        <button className="st-button st-button-secondary st-chat-tool st-gif-button" type="button"
          title="Choose a GIF file (maximum 20 MB)" onClick={() => gifInputRef.current?.click()}>GIF</button>
        <input ref={gifInputRef} className="st-hidden-input" type="file" accept="image/gif"
          onChange={(event) => chooseFile(event, true)} />
        {recording ? (
          <button className="st-button st-chat-recording" type="button" onClick={stopRecording}><StopCircle size={16} /> Stop</button>
        ) : (
          <button className="st-button st-button-secondary st-chat-record" type="button"
            title="Record a voice note" aria-label="Record a voice note" onClick={() => void startRecording()}><Mic size={17} /></button>
        )}
        <textarea ref={textareaRef} aria-label="Write a message" rows="1" maxLength="4000" value={draft}
          onChange={(event) => setDraft(event.target.value)} placeholder="Write a message..." />
        <button className="st-button st-button-primary" type="submit"
          disabled={sending || (!draft.trim() && !pendingFile)}>{sending ? "Sending..." : <><span>Send</span><Send size={15} /></>}</button>
      </form>
      <small className="st-chat-size-note">GIFs up to 20 MB; other attachments up to 15 MB.</small>
    </>
  );
}
