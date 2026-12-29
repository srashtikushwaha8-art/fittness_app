import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Info,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
  XCircle,
} from "lucide-react";
import {
  apiGetCvWorkoutSessions,
  apiSaveCvWorkoutSession,
  CvDetectedIssue,
  CvWorkoutSessionRecord,
} from "../services/api";

type Mode = "camera" | "upload";
type ExerciseId =
  | "squats"
  | "bicep_curls"
  | "pushups"
  | "lunges"
  | "shoulder_press"
  | "plank"
  | "deadlift"
  | "jumping_jacks"
  | "crunches"
  | "lateral_raises";

interface LandmarkPoint {
  x: number;
  y: number;
  visibility: number;
}

interface FeedbackItem {
  type: "good" | "warn" | "error";
  color?: "green" | "orange" | "red";
  text: string;
}

interface SessionSummary {
  exercise: string;
  exercise_label: string;
  total_reps: number;
  correct_reps: number;
  incorrect_reps: number;
  duration_sec: number;
  avg_visibility: number;
  avg_fps: number;
  detected_issues: CvDetectedIssue[];
}

interface WsPosePayload {
  detected?: boolean;
  landmarks?: LandmarkPoint[];
  angles?: Record<string, number>;
  feedback?: FeedbackItem[];
  exercise?: string;
  exercise_label?: string;
  fps?: number;
  visibility_pct?: number;
  rep_count?: number;
  correct_reps?: number;
  incorrect_reps?: number;
  state?: string;
  status?: string;
  depth_pct?: number;
  summary?: SessionSummary;
  type?: string;
}

const EXERCISE_LIST: Array<{ id: ExerciseId; label: string; short: string }> = [
  { id: "squats", label: "Squats", short: "SQUAT" },
  { id: "bicep_curls", label: "Bicep Curls", short: "BICEP CURL" },
  { id: "pushups", label: "Push-ups", short: "PUSH-UP" },
  { id: "lunges", label: "Lunges", short: "LUNGE" },
  { id: "shoulder_press", label: "Shoulder Press", short: "SHOULDER PRESS" },
  { id: "plank", label: "Plank", short: "PLANK" },
  { id: "deadlift", label: "Deadlift", short: "DEADLIFT" },
  { id: "jumping_jacks", label: "Jumping Jacks", short: "JUMPING JACK" },
  { id: "crunches", label: "Crunches", short: "CRUNCH" },
  { id: "lateral_raises", label: "Lateral Raises", short: "LATERAL RAISE" },
];

// Connections over the 17 mapped landmarks (0..16)
const JOINT_PAIRS: Array<[number, number]> = [
  [0, 1], [1, 3], [0, 2], [2, 4],
  [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
  [5, 11], [6, 12], [11, 12],
  [11, 13], [13, 15], [12, 14], [14, 16],
];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const OpenCVScreen: React.FC = () => {
  const [mode, setMode] = useState<Mode>("camera");
  const [exercise, setExercise] = useState<ExerciseId>("squats");
  const [analyzing, setAnalyzing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [backendReady, setBackendReady] = useState<boolean | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [localOpenCvActive, setLocalOpenCvActive] = useState(false);
  const [localStreamKey, setLocalStreamKey] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);

  const [landmarks, setLandmarks] = useState<LandmarkPoint[]>([]);
  const [angles, setAngles] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [repCount, setRepCount] = useState(0);
  const [correctReps, setCorrectReps] = useState(0);
  const [incorrectReps, setIncorrectReps] = useState(0);
  const [exerciseState, setExerciseState] = useState<string>("STANDING");
  const [trackingStatus, setTrackingStatus] = useState<string>("READY");
  const [fps, setFps] = useState<number>(0);
  const [visibilityPct, setVisibilityPct] = useState<number>(0);
  const [depthPct, setDepthPct] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [workoutSummary, setWorkoutSummary] = useState<SessionSummary | null>(null);
  const [history, setHistory] = useState<CvWorkoutSessionRecord[]>([]);
  const [savingSummary, setSavingSummary] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const latestSummaryRef = useRef<SessionSummary | null>(null);
  const analyzingRef = useRef(analyzing);
  const pausedRef = useRef(paused);
  const exerciseRef = useRef(exercise);

  analyzingRef.current = analyzing;
  pausedRef.current = paused;
  exerciseRef.current = exercise;

  const loadHistory = useCallback(() => {
    apiGetCvWorkoutSessions(10)
      .then((data) => setHistory(data.sessions || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/posture/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setBackendReady(Boolean(data?.ready)))
      .catch(() => setBackendReady(false));
    loadHistory();
  }, [loadHistory]);

  // Workout timer
  useEffect(() => {
    if (!analyzing || paused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [analyzing, paused]);

  // Poll telemetry when local OpenCV webcam stream fallback is active
  useEffect(() => {
    if (!localOpenCvActive) return;
    const id = window.setInterval(() => {
      fetch(`/api/posture/local-webcam/telemetry?exercise=${encodeURIComponent(exerciseRef.current)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          if (data.error) {
            setCameraError(data.error);
            setLocalOpenCvActive(false);
            setCameraActive(false);
            setAnalyzing(false);
            setTrackingStatus("CAMERA ERROR");
            return;
          }
          setFps(data.fps ?? 0);
          setVisibilityPct(data.visibility_pct ?? 0);
          setDepthPct(data.depth_pct ?? 0);
          setRepCount(data.rep_count ?? 0);
          setCorrectReps(data.correct_reps ?? 0);
          setIncorrectReps(data.incorrect_reps ?? 0);
          setExerciseState(data.state || "STANDING");
          setTrackingStatus(data.status || "TRACKING");
          setFeedback(data.feedback || []);
          setAngles(data.angles || {});
          if (data.summary) latestSummaryRef.current = data.summary;
        })
        .catch(() => {});
    }, 250);
    return () => window.clearInterval(id);
  }, [localOpenCvActive]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current && mode === "camera") {
      videoRef.current.srcObject = null;
    }
    if (localOpenCvActive) {
      fetch("/api/posture/local-webcam/stop", { method: "POST" }).catch(() => {});
      setLocalOpenCvActive(false);
    }
    setCameraActive(false);
  }, [mode, localOpenCvActive]);

  const closeWebSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    inFlightRef.current = false;
    setWsConnected(false);
  }, []);

  const activateLocalOpenCvCam = () => {
    setCameraError(null);
    fetch(`/api/posture/local-webcam/start?exercise=${encodeURIComponent(exerciseRef.current)}`, {
      method: "POST",
    }).catch(() => {});
    setLocalStreamKey((k) => k + 1);
    setLocalOpenCvActive(true);
    setCameraActive(true);
    setAnalyzing(true);
    setPaused(false);
    setTrackingStatus("TRACKING");
  };

  const startCamera = async (): Promise<"browser" | "local" | false> => {
    setCameraError(null);
    const isLocalHost =
      window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!navigator.mediaDevices?.getUserMedia) {
      if (isLocalHost) {
        activateLocalOpenCvCam();
        return "local";
      }
      setCameraError("Camera API is unavailable in this browser.");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          setCameraError("Camera disconnected. Please reconnect your webcam.");
          setCameraActive(false);
          setAnalyzing(false);
          setTrackingStatus("DISCONNECTED");
          closeWebSocket();
        };
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      return "browser";
    } catch (err) {
      if (isLocalHost) {
        activateLocalOpenCvCam();
        return "local";
      }
      const msg =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Camera permission denied. Allow webcam access or upload a workout video."
          : "No webcam detected or camera is busy. You can still upload a video.";
      setCameraError(msg);
      setTrackingStatus("CAMERA ERROR");
      return false;
    }
  };

  const sendNextFrame = useCallback(() => {
    if (!analyzingRef.current || pausedRef.current) return;
    const ws = wsRef.current;
    const video = videoRef.current;
    const canvas = captureCanvasRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !video || !canvas) return;
    if (video.readyState < 2 || video.videoWidth === 0) return;
    if (inFlightRef.current) return;

    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageBase64 = canvas.toDataURL("image/jpeg", 0.65);

    inFlightRef.current = true;
    ws.send(JSON.stringify({ action: "frame", image_base64: imageBase64, exercise: exerciseRef.current }));
  }, []);

  const openWebSocket = useCallback(() => {
    closeWebSocket();
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/api/posture/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(JSON.stringify({ action: "config", exercise: exerciseRef.current }));
      window.setTimeout(() => sendNextFrame(), 50);
    };

    ws.onmessage = (ev) => {
      inFlightRef.current = false;
      try {
        const data: WsPosePayload = JSON.parse(ev.data);
        if (data.type === "config_ack" || data.type === "reset_ack") {
          if (analyzingRef.current && !pausedRef.current) {
            window.setTimeout(() => sendNextFrame(), 30);
          }
          return;
        }
        if (data.landmarks) setLandmarks(data.landmarks);
        if (data.angles) setAngles(data.angles);
        if (data.feedback) setFeedback(data.feedback);
        if (typeof data.rep_count === "number") setRepCount(data.rep_count);
        if (typeof data.correct_reps === "number") setCorrectReps(data.correct_reps);
        if (typeof data.incorrect_reps === "number") setIncorrectReps(data.incorrect_reps);
        if (data.state) setExerciseState(data.state);
        if (data.status) setTrackingStatus(data.status);
        if (typeof data.fps === "number") setFps(data.fps);
        if (typeof data.visibility_pct === "number") setVisibilityPct(data.visibility_pct);
        if (typeof data.depth_pct === "number") setDepthPct(data.depth_pct);
        if (data.summary) latestSummaryRef.current = data.summary;
      } catch {
        // ignore malformed packet
      }

      if (analyzingRef.current && !pausedRef.current) {
        window.requestAnimationFrame(() => sendNextFrame());
      }
    };

    ws.onerror = () => {
      inFlightRef.current = false;
      setWsConnected(false);
    };

    ws.onclose = () => {
      inFlightRef.current = false;
      setWsConnected(false);
    };
  }, [closeWebSocket, sendNextFrame]);

  // Fallback heartbeat if a frame was skipped before video readyState reached 2
  useEffect(() => {
    if (!analyzing || paused) return;
    const id = window.setInterval(() => {
      if (!inFlightRef.current) sendNextFrame();
    }, 300);
    return () => window.clearInterval(id);
  }, [analyzing, paused, sendNextFrame]);

  const handleStart = async () => {
    setWorkoutSummary(null);
    if (mode === "camera" && !cameraActive) {
      const camMode = await startCamera();
      if (!camMode) return;
      if (camMode === "local") return;
    }
    if (localOpenCvActive) return;
    if (mode === "upload" && videoRef.current && uploadedVideoUrl) {
      videoRef.current.play().catch(() => {});
    }
    setPaused(false);
    setAnalyzing(true);
    setTrackingStatus("TRACKING");
    openWebSocket();
  };

  const handlePauseToggle = () => {
    if (!analyzing) return;
    const nextPaused = !paused;
    setPaused(nextPaused);
    setTrackingStatus(nextPaused ? "PAUSED" : "TRACKING");
    if (localOpenCvActive) {
      fetch(`/api/posture/local-webcam/pause?paused=${nextPaused}`, { method: "POST" }).catch(() => {});
      return;
    }
    if (mode === "upload" && videoRef.current) {
      if (nextPaused) videoRef.current.pause();
      else videoRef.current.play().catch(() => {});
    }
    if (!nextPaused) {
      window.setTimeout(() => sendNextFrame(), 30);
    }
  };

  const handleStop = async () => {
    setAnalyzing(false);
    setPaused(false);
    setTrackingStatus("STOPPED");
    closeWebSocket();
    if (mode === "camera") stopCamera();
    if (mode === "upload" && videoRef.current) videoRef.current.pause();

    const activeEx = EXERCISE_LIST.find((e) => e.id === exercise) || EXERCISE_LIST[0];
    const summary: SessionSummary = latestSummaryRef.current
      ? { ...latestSummaryRef.current, duration_sec: Math.max(elapsedSec, latestSummaryRef.current.duration_sec) }
      : {
          exercise,
          exercise_label: activeEx.short,
          total_reps: repCount,
          correct_reps: correctReps,
          incorrect_reps: incorrectReps,
          duration_sec: elapsedSec,
          avg_visibility: visibilityPct,
          avg_fps: fps,
          detected_issues: [],
        };

    setWorkoutSummary(summary);
    setSavingSummary(true);
    try {
      await apiSaveCvWorkoutSession({
        exercise: summary.exercise,
        total_reps: summary.total_reps,
        correct_reps: summary.correct_reps,
        incorrect_reps: summary.incorrect_reps,
        duration_sec: summary.duration_sec,
        avg_visibility: summary.avg_visibility,
        avg_fps: summary.avg_fps,
        detected_issues: summary.detected_issues,
      });
      loadHistory();
    } catch {
      // Keep local summary visible even if offline
    } finally {
      setSavingSummary(false);
    }
  };

  const handleReset = () => {
    setRepCount(0);
    setCorrectReps(0);
    setIncorrectReps(0);
    setExerciseState("STANDING");
    setDepthPct(0);
    setElapsedSec(0);
    setFeedback([]);
    setWorkoutSummary(null);
    latestSummaryRef.current = null;
    if (localOpenCvActive) {
      fetch("/api/posture/local-webcam/reset", { method: "POST" }).catch(() => {});
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: "reset" }));
    }
  };

  const handleExerciseChange = (nextEx: ExerciseId) => {
    setExercise(nextEx);
    setRepCount(0);
    setCorrectReps(0);
    setIncorrectReps(0);
    setExerciseState("STANDING");
    setDepthPct(0);
    setFeedback([]);
    setWorkoutSummary(null);
    latestSummaryRef.current = null;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: "config", exercise: nextEx }));
    }
  };

  const handleUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    const url = URL.createObjectURL(file);
    setUploadedVideoUrl(url);
    setCameraError(null);
    setAnalyzing(false);
    setLandmarks([]);
    setFeedback([]);
  };

  useEffect(() => {
    return () => {
      closeWebSocket();
      stopCamera();
      if (uploadedVideoUrl) URL.revokeObjectURL(uploadedVideoUrl);
    };
  }, [closeWebSocket, stopCamera, uploadedVideoUrl]);

  const activeExMeta = EXERCISE_LIST.find((e) => e.id === exercise) || EXERCISE_LIST[0];
  const hasRedError = feedback.some((f) => f.color === "red" || f.type === "error");
  const hasOrangeWarn = feedback.some((f) => f.color === "orange" || f.type === "warn");

  const skeletonStroke = hasRedError ? "#EF4444" : hasOrangeWarn ? "#F59E0B" : "#22C55E";

  // Joint angle labels anchored near landmarks (landmarks indices: 5=L_sh, 6=R_sh, 7=L_el, 8=R_el, 11=L_hip, 12=R_hip, 13=L_knee, 14=R_knee)
  const angleLabels: Array<{ idx: number; label: string; value?: number }> = [
    { idx: 13, label: "L Knee", value: angles.left_knee },
    { idx: 14, label: "R Knee", value: angles.right_knee },
    { idx: 11, label: "L Hip", value: angles.left_hip },
    { idx: 12, label: "R Hip", value: angles.right_hip },
    { idx: 7, label: "L Elbow", value: angles.left_elbow },
    { idx: 8, label: "R Elbow", value: angles.right_elbow },
    { idx: 5, label: "Shoulder", value: angles.shoulder_angle },
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto no-scrollbar pb-8 bg-[#12161F] text-slate-100">
      <canvas ref={captureCanvasRef} className="hidden" />

      {/* TOP LIVE ANALYTICS BAR */}
      <div className="px-3 sm:px-5 pt-3 pb-2 bg-[#1A202C] border-b border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-wide text-white">
                AI & CV Exercise Tracker
              </h1>
              <p className="text-[10px] text-slate-400">
                OpenCV + MediaPipe • {backendReady ? "Pose Engine Ready" : backendReady === false ? "Engine Offline" : "Checking Engine…"}
                {wsConnected ? " • WS Live" : ""}
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex gap-1 bg-[#12161F] p-1 rounded-lg border border-slate-800">
            {[
              { id: "camera" as Mode, label: "Webcam", Icon: Camera },
              { id: "upload" as Mode, label: "Video", Icon: Upload },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAnalyzing(false);
                  setPaused(false);
                  closeWebSocket();
                  stopCamera();
                  setLandmarks([]);
                  setFeedback([]);
                  setMode(id);
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  mode === id ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="w-3 h-3" /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Status Metrics Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Exercise</p>
            <p className="text-xs font-extrabold text-emerald-400 truncate">{activeExMeta.short}</p>
          </div>
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">FPS</p>
            <p className="text-xs font-extrabold text-white">{fps}</p>
          </div>
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Visibility</p>
            <p
              className={`text-xs font-extrabold ${
                visibilityPct === 0
                  ? "text-slate-400"
                  : visibilityPct < 55
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}
            >
              {visibilityPct}%
            </p>
          </div>
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Reps</p>
            <p className="text-xs font-extrabold text-white">{String(repCount).padStart(2, "0")}</p>
          </div>
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">State</p>
            <p className="text-[11px] font-extrabold text-sky-400 truncate">{exerciseState}</p>
          </div>
          <div className="bg-[#12161F] border border-slate-800 rounded-lg px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Status</p>
            <p
              className={`text-[11px] font-extrabold truncate ${
                trackingStatus === "TRACKING"
                  ? "text-emerald-400"
                  : trackingStatus === "LOW VISIBILITY" || trackingStatus === "PAUSED"
                  ? "text-amber-400"
                  : trackingStatus === "CAMERA ERROR" || trackingStatus === "DISCONNECTED"
                  ? "text-red-400"
                  : "text-slate-300"
              }`}
            >
              {trackingStatus}
            </p>
          </div>
        </div>
      </div>

      {/* CENTER: LARGE LIVE CAMERA PREVIEW + SKELETON OVERLAY */}
      <div className="px-3 sm:px-5 pt-3">
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] sm:aspect-[16/10] border border-slate-800 shadow-lg">
          {localOpenCvActive ? (
            <img
              src={`/api/posture/local-webcam/frame?t=${localStreamKey}`}
              alt="Live OpenCV Pose Tracking"
              onLoad={() => {
                if (localOpenCvActive) {
                  window.setTimeout(() => setLocalStreamKey((k) => k + 1), 35);
                }
              }}
              onError={() => {
                if (localOpenCvActive) {
                  window.setTimeout(() => setLocalStreamKey((k) => k + 1), 150);
                }
              }}
              className="w-full h-full object-contain"
            />
          ) : (
            <video
              ref={videoRef}
              src={mode === "upload" && uploadedVideoUrl ? uploadedVideoUrl : undefined}
              controls={mode === "upload" && Boolean(uploadedVideoUrl)}
              loop
              playsInline
              muted={mode === "camera"}
              className={`w-full h-full object-cover ${
                (mode === "camera" && !cameraActive) || (mode === "upload" && !uploadedVideoUrl)
                  ? "hidden"
                  : "block"
              }`}
            />
          )}

          {/* Idle / Error Placeholder */}
          {((mode === "camera" && !cameraActive && !localOpenCvActive) ||
            (mode === "upload" && !uploadedVideoUrl)) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center">
                <Camera className="w-7 h-7 text-emerald-400" />
              </div>
              {cameraError ? (
                <div className="space-y-3 max-w-sm">
                  <p className="text-xs sm:text-sm text-red-400 font-semibold">{cameraError}</p>
                  {mode === "camera" && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCameraError(null);
                          void startCamera();
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400"
                      >
                        Retry Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCameraError(null);
                          setMode("upload");
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold hover:bg-slate-700"
                      >
                        Upload Video Instead
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-slate-300 font-medium max-w-sm">
                  {mode === "camera"
                    ? "Click Start Analysis to enable your webcam and real-time MediaPipe pose tracking."
                    : "Choose a workout video (.mp4 / .mov) to run OpenCV + MediaPipe posture analysis."}
                </p>
              )}
              {mode === "upload" && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400"
                >
                  Select Video File
                </button>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleUploadChange}
            className="hidden"
          />

          {/* MediaPipe Skeleton & Joint Angle SVG Overlay */}
          {analyzing && landmarks.length >= 17 && (
            <svg
              viewBox="0 0 1 1"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              {JOINT_PAIRS.map(([a, b], i) => {
                const p1 = landmarks[a];
                const p2 = landmarks[b];
                if (!p1 || !p2 || p1.visibility < 0.35 || p2.visibility < 0.35) return null;
                return (
                  <line
                    key={i}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={skeletonStroke}
                    strokeWidth="0.008"
                    strokeLinecap="round"
                  />
                );
              })}
              {landmarks.map((pt, i) =>
                pt.visibility >= 0.35 ? (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r="0.011"
                    fill="#FFFFFF"
                    stroke={skeletonStroke}
                    strokeWidth="0.005"
                  />
                ) : null
              )}
              {/* Joint Angle Labels near body joints */}
              {angleLabels.map(({ idx, label, value }) => {
                const pt = landmarks[idx];
                if (!pt || pt.visibility < 0.45 || value === undefined) return null;
                return (
                  <g key={label}>
                    <rect
                      x={Math.min(0.84, Math.max(0.01, pt.x + 0.015))}
                      y={Math.min(0.92, Math.max(0.02, pt.y - 0.025))}
                      width="0.14"
                      height="0.036"
                      rx="0.008"
                      fill="rgba(15, 23, 42, 0.82)"
                    />
                    <text
                      x={Math.min(0.84, Math.max(0.01, pt.x + 0.015)) + 0.01}
                      y={Math.min(0.92, Math.max(0.02, pt.y - 0.025)) + 0.024}
                      fill="#22C55E"
                      fontSize="0.021"
                      fontWeight="700"
                    >
                      {label}: {value}°
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {/* Top-Left HUD Overlay (Timer + Correct/Incorrect + Torso Lean) */}
          {analyzing && (
            <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-bold">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>{formatDuration(elapsedSec)}</span>
                <span className="text-emerald-400 ml-1">✓ {correctReps}</span>
                <span className="text-red-400">✕ {incorrectReps}</span>
              </div>
              {angles.torso_inclination !== undefined && (
                <div className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-semibold text-slate-200">
                  Torso Lean: <span className="text-emerald-400 font-bold">{angles.torso_inclination}°</span>
                </div>
              )}
            </div>
          )}

          {/* Right-Side Rep Depth Progress Bar (inspired by reference video) */}
          {analyzing && (
            <div className="absolute right-3 top-12 bottom-12 w-3.5 rounded-full bg-slate-900/85 border border-slate-700 overflow-hidden flex flex-col justify-end pointer-events-none">
              <div
                className="w-full transition-all duration-100 rounded-full"
                style={{
                  height: `${depthPct}%`,
                  backgroundColor: hasRedError ? "#EF4444" : "#22C55E",
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM: EXERCISE SELECTION, LIVE FEEDBACK, CONTROLS */}
      <div className="px-3 sm:px-5 mt-3 space-y-3">
        {/* Exercise Selection */}
        <div className="bg-[#1A202C] border border-slate-800 rounded-2xl p-3">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-2">
            Select Exercise
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EXERCISE_LIST.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => handleExerciseChange(ex.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  exercise === ex.id
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-[#12161F] text-slate-300 border-slate-700 hover:border-slate-500"
                }`}
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons: Start Analysis, Pause, Stop, Reset */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            disabled={analyzing || (mode === "upload" && !uploadedVideoUrl)}
            onClick={handleStart}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs sm:text-sm hover:bg-emerald-400 disabled:opacity-40 transition-all"
          >
            <Play className="w-4 h-4" /> Start Analysis
          </button>

          <button
            type="button"
            disabled={!analyzing}
            onClick={handlePauseToggle}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm hover:bg-amber-400 disabled:opacity-40 transition-all"
          >
            <Pause className="w-4 h-4" /> {paused ? "Resume" : "Pause"}
          </button>

          <button
            type="button"
            disabled={!analyzing && elapsedSec === 0 && repCount === 0}
            onClick={handleStop}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-red-600 text-white font-extrabold text-xs sm:text-sm hover:bg-red-500 disabled:opacity-40 transition-all"
          >
            <Square className="w-4 h-4" /> Stop
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl bg-[#1A202C] border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm hover:bg-slate-800 transition-all"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>

        {/* Live Feedback Panel */}
        <div className="bg-[#1A202C] border border-slate-800 rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
              Live Posture Feedback
            </p>
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-emerald-400" /> Visibility: {visibilityPct}%
            </span>
          </div>

          {feedback.length === 0 ? (
            <p className="text-xs text-slate-400">
              Start analysis to receive real-time form cues and repetition feedback.
            </p>
          ) : (
            <div className="space-y-1.5">
              {feedback.map((fb, idx) => {
                const color = fb.color || (fb.type === "error" ? "red" : fb.type === "warn" ? "orange" : "green");
                const style =
                  color === "red"
                    ? "bg-red-500/15 border-red-500/40 text-red-300"
                    : color === "orange"
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300";
                return (
                  <div key={idx} className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${style}`}>
                    {color === "red" ? (
                      <XCircle className="w-4 h-4 shrink-0 text-red-400" />
                    ) : color === "orange" ? (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    )}
                    <span>{fb.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* WORKOUT SUMMARY (shown after Stop) */}
        {workoutSummary && (
          <div className="bg-[#1A202C] border border-emerald-500/40 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-white">Workout Summary — {workoutSummary.exercise_label}</h2>
              <span className="text-[10px] text-emerald-400 font-semibold">
                {savingSummary ? "Saving to SQLite…" : "Saved to History"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-[#12161F] rounded-xl p-2.5 border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase">Total Reps</p>
                <p className="text-lg font-extrabold text-white">{workoutSummary.total_reps}</p>
                <p className="text-[10px] text-slate-400">
                  ✓ {workoutSummary.correct_reps} / ✕ {workoutSummary.incorrect_reps}
                </p>
              </div>
              <div className="bg-[#12161F] rounded-xl p-2.5 border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase">Duration</p>
                <p className="text-lg font-extrabold text-white">{formatDuration(workoutSummary.duration_sec)}</p>
              </div>
              <div className="bg-[#12161F] rounded-xl p-2.5 border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase">Avg Visibility</p>
                <p className="text-lg font-extrabold text-emerald-400">{workoutSummary.avg_visibility}%</p>
              </div>
              <div className="bg-[#12161F] rounded-xl p-2.5 border border-slate-800">
                <p className="text-[10px] text-slate-400 uppercase">Avg FPS</p>
                <p className="text-lg font-extrabold text-sky-400">{workoutSummary.avg_fps}</p>
              </div>
            </div>

            {workoutSummary.detected_issues.length > 0 ? (
              <div>
                <p className="text-[11px] font-bold text-slate-300 mb-1">Detected Movement Issues</p>
                <div className="flex flex-wrap gap-1.5">
                  {workoutSummary.detected_issues.map((item) => (
                    <span
                      key={item.issue}
                      className="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-[11px] font-semibold"
                    >
                      {item.issue} ({item.count}x)
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-emerald-400 font-semibold">No major movement issues detected.</p>
            )}
          </div>
        )}

        {/* WORKOUT HISTORY (SQLite) */}
        {history.length > 0 && (
          <div className="bg-[#1A202C] border border-slate-800 rounded-2xl p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <History className="w-4 h-4 text-emerald-400" />
              <p className="text-[11px] uppercase tracking-wider text-slate-300 font-bold">
                Recent Workout History
              </p>
            </div>
            <div className="space-y-1.5">
              {history.slice(0, 5).map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#12161F] border border-slate-800 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{h.exercise_label}</span>
                    <span className="text-slate-400 ml-2">• {formatDuration(h.duration_sec)}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-emerald-400 font-bold">{h.total_reps} reps</span>
                    <span className="text-slate-400">{h.avg_visibility}% vis</span>
                    <span className="text-slate-400">{h.avg_fps} FPS</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Setup & Safety Note */}
        <div className="bg-[#1A202C] border border-slate-800 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-slate-400">
          <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <p>
            Stand 5–6 feet back in good lighting so your full body is visible. Computer-vision angle tracking provides general fitness guidance only and is not a medical safety assessment.
          </p>
        </div>
      </div>
    </div>
  );
};
