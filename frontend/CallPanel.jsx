import { Client } from "@stomp/stompjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clock3, Maximize2, Mic, MicOff, Minimize2, PhoneOff, Video, VideoOff, X } from "lucide-react";
import { API_BASE_URL, apiRequest } from "./api.js";

function CallIcon({ name }) {
  const paths = {
    camera: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
    cameraOff: <><path d="m3 3 18 18M10.6 6H14a2 2 0 0 1 2 2v1l5-3v10l-3.1-1.9M6 6.6A2 2 0 0 0 5 8v8a2 2 0 0 0 2 2h7a2 2 0 0 0 1.4-.6" /></>,
    check: <><path d="m5 12 4 4L19 6" /><path d="M12 22a10 10 0 1 0-10-10" /></>,
    headset: <><path d="M3 14v-3a9 9 0 0 1 18 0v3" /><path d="M5 14h2a2 2 0 0 1 2 2v3H7a4 4 0 0 1-4-4v-1Zm14 0h2v1a4 4 0 0 1-4 4h-2v-3a2 2 0 0 1 2-2h2Z" /></>,
    mic: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" /></>,
    micOff: <><path d="m3 3 18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 9V5a3 3 0 0 0-5.8-1M5 10v2a7 7 0 0 0 12 5M19 10v2m-7 7v3m-4 0h8" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5M10.8 7v7.6M7 10.8h7.6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    video: <><rect x="3" y="5" width="13" height="14" rx="2" /><path d="m16 10 5-3v10l-5-3" /></>,
    x: <><path d="m18 6-12 12M6 6l12 12" /></>,
  };
  return <svg className="st-call-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function getSocketUrl() {
  const url = new URL(API_BASE_URL, window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws";
  url.search = "";
  url.hash = "";
  return url.toString();
}

function formatCallDuration(seconds) {
  const total = Math.max(0, seconds || 0);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;
  if (hours) return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

export default function CallPanel({ session }) {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [remoteVideoReady, setRemoteVideoReady] = useState(false);
  const [matchedUsername, setMatchedUsername] = useState("");
  const [callDuration, setCallDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [previewOffset, setPreviewOffset] = useState({ x: 0, y: 0 });
  const clientRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const roomIdRef = useRef(null);
  const stageRef = useRef(null);
  const callStartedAtRef = useRef(null);
  const previewDragRef = useRef(null);
  const queuedSignalsRef = useRef([]);
  const queuedCandidatesRef = useRef([]);
  const stoppingRef = useRef(true);

  const releaseMedia = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    setRemoteVideoReady(false);
    setMatchedUsername("");
    queuedSignalsRef.current = [];
    queuedCandidatesRef.current = [];
    callStartedAtRef.current = null;
    setCallDuration(0);
    setPreviewOffset({ x: 0, y: 0 });
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    roomIdRef.current = null;
  }, []);

  const stopSession = useCallback((notifyServer, nextStatus = "idle", nextMessage = "") => {
    stoppingRef.current = true;
    const client = clientRef.current;
    if (notifyServer && client?.connected) {
      client.publish({ destination: "/app/call.leave", body: "{}" });
    }
    clientRef.current = null;
    if (client) void client.deactivate();
    releaseMedia();
    setStatus(nextStatus);
    setMessage(nextMessage);
  }, [releaseMedia]);

  const failSession = useCallback((reason) => {
    stopSession(false, "error", reason);
  }, [stopSession]);

  const sendSignal = useCallback((type, data) => {
    const client = clientRef.current;
    if (!client?.connected || !roomIdRef.current) return;
    client.publish({
      destination: "/app/call.signal",
      body: JSON.stringify({ roomId: roomIdRef.current, type, data }),
    });
  }, []);

  const createPeerConnection = useCallback((client, roomId, iceServers) => {
    const peer = new RTCPeerConnection({ iceServers });
    peerRef.current = peer;
    const remoteStream = new MediaStream();
    remoteStreamRef.current = remoteStream;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
    peer.ontrack = (event) => {
      if (event.track.kind === "video") {
        setRemoteVideoReady(true);
        event.track.onmute = () => setRemoteVideoReady(false);
        event.track.onunmute = () => setRemoteVideoReady(true);
        event.track.onended = () => setRemoteVideoReady(false);
      }
      for (const track of event.streams[0]?.getTracks() || [event.track]) {
        if (!remoteStream.getTracks().some((existing) => existing.id === track.id)) {
          remoteStream.addTrack(track);
        }
      }
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
    };
    peer.onicecandidate = (event) => {
      if (event.candidate && roomIdRef.current === roomId && client.connected) {
        sendSignal("ice", event.candidate.toJSON());
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") {
        if (!callStartedAtRef.current) callStartedAtRef.current = Date.now();
        setStatus("connected");
        setMessage("You are connected. Say hello to your study partner.");
      } else if (peer.connectionState === "failed") {
        failSession("The call could not connect. Check your network or configure a TURN server, then try again.");
      } else if (peer.connectionState === "disconnected") {
        setMessage("The connection was interrupted. Trying to reconnect...");
      }
    };
    for (const track of localStreamRef.current.getTracks()) {
      peer.addTrack(track, localStreamRef.current);
    }
    return peer;
  }, [failSession, sendSignal]);

  const applySignal = useCallback(async (event) => {
    const peer = peerRef.current;
    if (!peer || event.roomId !== roomIdRef.current) {
      queuedSignalsRef.current.push(event);
      return;
    }

    if (event.type === "offer") {
      await peer.setRemoteDescription(event.data);
      for (const candidate of queuedCandidatesRef.current.splice(0)) {
        await peer.addIceCandidate(candidate);
      }
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      sendSignal("answer", peer.localDescription);
    } else if (event.type === "answer") {
      await peer.setRemoteDescription(event.data);
      for (const candidate of queuedCandidatesRef.current.splice(0)) {
        await peer.addIceCandidate(candidate);
      }
    } else if (event.type === "ice") {
      const candidate = new RTCIceCandidate(event.data);
      if (peer.remoteDescription) {
        await peer.addIceCandidate(candidate);
      } else {
        queuedCandidatesRef.current.push(candidate);
      }
    }
  }, [sendSignal]);

  const prepareCall = useCallback(async (event, client) => {
    if (!event.roomId || roomIdRef.current === event.roomId) return;
    roomIdRef.current = event.roomId;
    setMatchedUsername(event.peerUsername || "");
    setStatus("matched");
    setMessage("You found a study partner. Allow microphone and camera access to connect.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: videoEnabled ? { facingMode: "user" } : false,
      });
      if (stoppingRef.current || roomIdRef.current !== event.roomId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      localStreamRef.current = stream;
      setMicEnabled(true);
      setCameraEnabled(videoEnabled);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      const { iceServers } = await apiRequest("/api/calls/ice-servers", { session });
      const peer = createPeerConnection(client, event.roomId, iceServers);
      setStatus("calling");
      setMessage("Connecting your private call...");

      if (event.initiator) {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        sendSignal("offer", peer.localDescription);
      }
      for (const queuedEvent of queuedSignalsRef.current.splice(0)) {
        await applySignal(queuedEvent);
      }
    } catch (error) {
      const reason = error.name === "NotAllowedError" || error.name === "PermissionDeniedError"
        ? "Allow camera and microphone access in your browser to join a call."
        : error.name === "NotFoundError"
          ? "No microphone or camera was found. Connect a device and try again."
          : error.message || "Could not start the call.";
      stopSession(true, "error", reason);
    }
  }, [applySignal, createPeerConnection, sendSignal, session, stopSession, videoEnabled]);

  const handleEvent = useCallback((event, client) => {
    if (event.type === "waiting") {
      setStatus("waiting");
      setMessage(event.message || "Waiting for another student to join the call queue...");
    } else if (event.type === "matched") {
      void prepareCall(event, client);
    } else if (event.type === "offer" || event.type === "answer" || event.type === "ice") {
      void applySignal(event).catch(() => failSession("The call signal could not be processed."));
    } else if (event.type === "peer_left") {
      stopSession(false, "idle", event.message || "Your study partner left the call.");
    } else if (event.type === "left") {
      stopSession(false, "idle", event.message || "You left the call.");
    } else if (event.type === "error") {
      failSession(event.message || "The call could not be started.");
    }
  }, [applySignal, failSession, prepareCall, stopSession]);

  const startMatching = useCallback(() => {
    if (!session?.accessToken || clientRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setStatus("error");
      setMessage("This browser cannot make calls. Use a current browser over HTTPS or localhost.");
      return;
    }
    stoppingRef.current = false;
    setStatus("connecting");
    setMessage("Connecting securely to the call service...");
    const client = new Client({
      brokerURL: getSocketUrl(),
      connectHeaders: { Authorization: `Bearer ${session.accessToken}` },
      debug: () => {},
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        if (stoppingRef.current) return;
        client.subscribe("/user/queue/call", (frame) => {
          try {
            handleEvent(JSON.parse(frame.body), client);
          } catch {
            failSession("The call service sent an invalid response.");
          }
        });
        client.publish({ destination: "/app/call.join", body: "{}" });
        setStatus("waiting");
        setMessage("Looking for another student who is ready to call...");
      },
      onStompError: (frame) => {
        failSession(frame.headers.message || "The call service rejected the connection. Sign in again and retry.");
      },
      onWebSocketError: () => {
        setStatus("connecting");
        setMessage("The call service is unavailable. Reconnecting...");
      },
      onWebSocketClose: () => {
        if (!stoppingRef.current) {
          releaseMedia();
          setStatus("connecting");
          setMessage("Connection lost. Reconnecting to the call service...");
        }
      },
    });
    clientRef.current = client;
    client.activate();
  }, [failSession, handleEvent, releaseMedia, session]);

  useEffect(() => () => {
    stoppingRef.current = true;
    if (clientRef.current?.connected) {
      clientRef.current.publish({ destination: "/app/call.leave", body: "{}" });
    }
    if (clientRef.current) void clientRef.current.deactivate();
    clientRef.current = null;
    releaseMedia();
  }, [releaseMedia]);

  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [status]);

  useEffect(() => {
    if (status !== "connected" || !callStartedAtRef.current) return undefined;
    const updateDuration = () => {
      setCallDuration(Math.max(0, Math.floor((Date.now() - callStartedAtRef.current) / 1000)));
    };
    updateDuration();
    const interval = window.setInterval(updateDuration, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  useEffect(() => {
    const handleFullscreenChange = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  function toggleTrack(kind) {
    const stream = localStreamRef.current;
    if (!stream) return;
    const tracks = kind === "audio" ? stream.getAudioTracks() : stream.getVideoTracks();
    const enabled = tracks.some((track) => !track.enabled);
    tracks.forEach((track) => { track.enabled = enabled; });
    if (kind === "audio") setMicEnabled(enabled);
    else setCameraEnabled(enabled);
  }

  async function toggleFullscreen() {
    if (!stageRef.current || typeof stageRef.current.requestFullscreen !== "function") return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stageRef.current.requestFullscreen();
    } catch {
      setMessage("Fullscreen mode is not available in this browser.");
    }
  }

  function startPreviewDrag(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    previewDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: previewOffset.x,
      offsetY: previewOffset.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function movePreview(event) {
    const drag = previewDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPreviewOffset({
      x: drag.offsetX + event.clientX - drag.startX,
      y: drag.offsetY + event.clientY - drag.startY,
    });
  }

  function stopPreviewDrag(event) {
    if (previewDragRef.current?.pointerId === event.pointerId) previewDragRef.current = null;
  }

  const inCall = status === "matched" || status === "calling" || status === "connected";

  const searching = status === "waiting" || status === "connecting";
  const participantName = matchedUsername || "Study partner";

  return (
    <section className="st-workspace-panel st-call-panel">
      <header className="st-call-panel-header">
        <div>
          <span className="st-section-kicker">STUDYTALK / COMMUNICATION</span>
          <h2>Find a Study Partner</h2>
          <p>Connect with another student who is ready to learn and communicate.</p>
        </div>
        <span className={`st-call-status-pill ${status === "connected" ? "is-connected" : searching ? "is-searching" : status === "error" ? "is-error" : ""}`}>
          <i />{status === "connected" ? "Connected" : status === "calling" || status === "matched" ? "Connecting" : searching ? "Searching" : status === "error" ? "Unavailable" : "Ready"}
        </span>
      </header>

      {inCall ? (
        <div ref={stageRef} className={`st-call-stage ${remoteVideoReady ? "has-remote-video" : ""}`}>
          <video className="st-call-remote-video" ref={remoteVideoRef} autoPlay playsInline aria-label={`${participantName} video`} />
          {!remoteVideoReady && (
            <div className="st-call-placeholder">
              <span className="st-call-avatar">{participantName.slice(0, 1).toUpperCase()}</span>
              <b>{participantName}</b>
              <small>{videoEnabled ? "Waiting for their camera" : "Audio call"}</small>
            </div>
          )}
          <div className="st-call-participant">
            <span className="st-call-live-dot" />
            <span><b>{participantName}</b><small>{status === "connected" ? "Study partner" : "Establishing a secure connection"}</small></span>
          </div>
          <span className="st-call-stage-status"><i />{status === "connected" ? "Call connected" : "Connecting securely"}</span>
          <div className="st-call-stage-meta">
            {status === "connected" && <span><Clock3 size={13} /> {formatCallDuration(callDuration)}</span>}
            {typeof stageRef.current?.requestFullscreen === "function" && (
              <button type="button" onClick={() => void toggleFullscreen()}
                aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}>
                {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}
          </div>
          {localStreamRef.current?.getVideoTracks().length > 0 && (
            <div className="st-call-video-local"
              style={{ transform: `translate(${previewOffset.x}px, ${previewOffset.y}px)` }}
              onPointerDown={startPreviewDrag} onPointerMove={movePreview} onPointerUp={stopPreviewDrag}
              onPointerCancel={stopPreviewDrag}>
              <video ref={localVideoRef} autoPlay muted playsInline aria-label="Your camera preview" />
              {!cameraEnabled && <span><CallIcon name="cameraOff" /> Camera off</span>}
              <small>You</small>
            </div>
          )}
        </div>
      ) : (
        <div className={`st-call-ready ${searching ? "is-searching" : ""} ${status === "error" ? "has-error" : ""}`}>
          <div className="st-call-ready-art"><span><CallIcon name={searching ? "search" : status === "error" ? "refresh" : "headset"} /></span></div>
          <div className="st-call-ready-copy">
            <span className="st-call-ready-kicker">{searching ? "RANDOM MATCHING" : status === "error" ? "CONNECTION ISSUE" : "STUDY TOGETHER"}</span>
            <b>{searching ? "Finding another student..." : status === "error" ? "We couldn’t connect" : "Ready when you are"}</b>
            <p>{searching ? "You’re opted in. We’ll connect as soon as another student joins the queue."
              : status === "error" ? message : "Join the queue when you’re ready. You’ll only match when another signed-in student opts in too."}</p>
            {searching && <span className="st-call-search-progress"><i /><i /><i /><small>Searching for a study partner</small></span>}
          </div>
          {searching && (
            <button type="button" className="st-button st-call-cancel is-enabled" onClick={() => stopSession(true, "idle", "You left the call queue.")}>
              <X size={18} strokeWidth={2.4} /> Cancel matching
            </button>
          )}
        </div>
      )}

      {!inCall && (
        <label className="st-call-video-option">
          <input type="checkbox" checked={videoEnabled} disabled={searching}
            onChange={(event) => setVideoEnabled(event.target.checked)} />
          <span><CallIcon name="video" /><b>Include my camera</b><small>Turn off for an audio-only call</small></span>
        </label>
      )}

      <div className={`st-call-actions ${inCall ? "is-in-call" : ""}`}>
        {!inCall && !searching && (
          <button type="button" className="st-button st-call-start" onClick={startMatching}>
            {status === "error" ? <CallIcon name="refresh" /> : <CallIcon name="search" />}
            {status === "error" ? "Try again" : "Start Random Match"}
          </button>
        )}
        {inCall && (
          <>
            <button type="button" className={`st-call-control ${micEnabled ? "" : "is-off"}`}
              onClick={() => toggleTrack("audio")} disabled={!localStreamRef.current?.getAudioTracks().length}
              aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"} aria-pressed={!micEnabled}
              title={micEnabled ? "Mute microphone" : "Unmute microphone"}>
              {micEnabled ? <Mic size={23} /> : <MicOff size={23} />}<span>{micEnabled ? "Mute" : "Unmute"}</span>
            </button>
            {videoEnabled && (
              <button type="button" className={`st-call-control ${cameraEnabled ? "" : "is-off"}`}
                onClick={() => toggleTrack("video")} disabled={!localStreamRef.current?.getVideoTracks().length}
                aria-label={cameraEnabled ? "Turn camera off" : "Turn camera on"} aria-pressed={!cameraEnabled}
                title={cameraEnabled ? "Turn camera off" : "Turn camera on"}>
                {cameraEnabled ? <Video size={23} /> : <VideoOff size={23} />}<span>{cameraEnabled ? "Camera" : "Camera off"}</span>
              </button>
            )}
            <button type="button" className="st-call-control st-call-control-end"
              onClick={() => stopSession(true, "idle", "Call ended.")} aria-label="End call" title="End call">
              <PhoneOff size={23} /><span>End call</span>
            </button>
          </>
        )}
      </div>
      {!inCall && status === "idle" && (
        <div className="st-call-privacy"><CallIcon name="shield" /><span><b>Your privacy matters</b><small>Your camera and microphone are requested only after a match. Both students must opt in.</small></span></div>
      )}
      {inCall && <p className="st-call-message" role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
