"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { UltravoxSession, Transcript } from "ultravox-client";
import { setLogLevel } from "livekit-client";

setLogLevel("silent");

export default function Home() {
  const [appState, setAppState] = useState<"idle" | "prep" | "ringing" | "live" | "ended">("idle");
  const [persona, setPersona] = useState("PRO");
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState("EN — India");
  const [voice, setVoice] = useState("Male");
  const [companyName, setCompanyName] = useState("");
  const [companyIndustry, setCompanyIndustry] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [txMsgCount, setTxMsgCount] = useState(0);
  const [amplitude, setAmplitude] = useState(0);
  const [callError, setCallError] = useState("");
  
  const [thinkStepsActive, setThinkStepsActive] = useState<any[]>([]);
  const [txFeed, setTxFeed] = useState<any[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reqRef = useRef<number>(0);
  const phaseRef = useRef(0);
  const targetAmpRef = useRef(0);
  const timerRef = useRef<any>(null);
  const uvSessionRef = useRef<UltravoxSession | null>(null);
  const ringAudioRef = useRef<any>(null);

  // Handle Ringing Sound (Programmatic Fallback)
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    let osc1: OscillatorNode | null = null;
    let osc2: OscillatorNode | null = null;
    let gainNode: GainNode | null = null;
    let interval: any = null;

    if (appState === "ringing") {
      console.log("🔔 Playing Synthetic Ringing Tone...");
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      const playRing = () => {
        if (!audioCtx) return;
        osc1 = audioCtx.createOscillator();
        osc2 = audioCtx.createOscillator();
        gainNode = audioCtx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc2.frequency.setValueAtTime(480, audioCtx.currentTime);

        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 2);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc1.start();
        osc2.start();
        osc1.stop(audioCtx.currentTime + 2);
        osc2.stop(audioCtx.currentTime + 2);
      };

      playRing();
      interval = setInterval(playRing, 3000);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (audioCtx) audioCtx.close();
    };
  }, [appState]);

  // Handle Ringing Sound (Programmatic Fallback)
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    let osc1: OscillatorNode | null = null;
    let osc2: OscillatorNode | null = null;
    let gainNode: GainNode | null = null;
    let interval: any = null;

    if (appState === "ringing") {
      console.log("🔔 Playing Synthetic Ringing Tone...");
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      const playRing = () => {
        if (!audioCtx) return;
        osc1 = audioCtx.createOscillator();
        osc2 = audioCtx.createOscillator();
        gainNode = audioCtx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc2.frequency.setValueAtTime(480, audioCtx.currentTime);

        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.1);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 2);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        osc1.start();
        osc2.start();
        osc1.stop(audioCtx.currentTime + 2);
        osc2.stop(audioCtx.currentTime + 2);
      };

      playRing();
      interval = setInterval(playRing, 3000);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (audioCtx) audioCtx.close();
    };
  }, [appState]);

  useEffect(() => {
    if (url.length > 2) {
      const host = url.replace(/https?:\/\//, '').split('/')[0];
      const parts = host.split('.');
      const name = parts[0] ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1) : "";
      setCompanyName(name);
      const inds = ['SaaS · B2B', 'E-commerce', 'Fintech', 'HR Tech', 'DevTools'];
      setCompanyIndustry(inds[Math.floor(Math.random() * inds.length)]);
    } else {
      setCompanyName("");
      setCompanyIndustry("");
    }
  }, [url]);

  const drawScope = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(30,37,53,0.8)';
    ctx.lineWidth = 0.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, (H / 4) * i); ctx.lineTo(W, (H / 4) * i); ctx.stroke();
    }
    for (let i = 1; i < 8; i++) {
      ctx.beginPath(); ctx.moveTo((W / 8) * i, 0); ctx.lineTo((W / 8) * i, H); ctx.stroke();
    }

    if (amplitude < 0.5) {
      ctx.strokeStyle = '#1E2535';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    } else {
      ctx.strokeStyle = '#00FFB2';
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      const steps = W;
      for (let x = 0; x < steps; x++) {
        const t = (x / steps) * Math.PI * 8 + phaseRef.current;
        const y = H / 2
          + Math.sin(t) * amplitude * (H / 2.6)
          + Math.sin(t * 2.3 + 1) * amplitude * (H / 6)
          + Math.sin(t * 0.7 - 0.5) * amplitude * (H / 10);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0,255,178,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < steps; x++) {
        const t = (x / steps) * Math.PI * 8 + phaseRef.current * 0.8;
        const y = H / 2 + Math.sin(t * 1.2) * amplitude * (H / 3.5);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    phaseRef.current += 0.06;
    setAmplitude(prev => prev + (targetAmpRef.current - prev) * 0.08);

    reqRef.current = requestAnimationFrame(drawScope);
  }, [amplitude]);

  useEffect(() => {
    reqRef.current = requestAnimationFrame(drawScope);
    return () => {
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
    };
  }, [drawScope]);

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = canvasRef.current.offsetWidth * window.devicePixelRatio || canvasRef.current.offsetWidth;
        canvasRef.current.height = 70;
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const setTargetAmplitude = (a: number) => {
    targetAmpRef.current = a;
  };

  const startTimer = () => {
    setElapsed(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed(prev => prev + 1);
    }, 1000);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const pushThinkStep = (idx: number) => {
    const thinkSteps = [
      ['›', 'Fetching company website…', 'active'],
      ['✓', 'HTML content retrieved (48KB)', 'done'],
      ['›', 'Extracting structured data…', 'active'],
      ['✓', 'Company name · industry detected', 'done'],
      ['›', 'Summarising value proposition…', 'active'],
      ['✓', 'Pitch angle identified', 'done'],
      ['›', 'Building cold call prompt…', 'active'],
      ['✓', 'Ultravox session initialised', 'done'],
      ['›', 'Opening voice channel…', 'active'],
      ['✓', 'Connected · call active', 'done'],
    ];
    if (idx < thinkSteps.length) {
      setThinkStepsActive(prev => {
        const newArr = [...prev, thinkSteps[idx]];
        if (newArr.length > 6) newArr.shift();
        return newArr;
      });
    }
  };

  const addTxBubble = (msg: { r: string, t?: string }, isTyping?: boolean) => {
    setTxFeed(prev => [...prev, { ...msg, isTyping, id: Date.now() + Math.random() }]);
    if (!isTyping) {
      setTxMsgCount(prev => prev + 1);
    }
  };

  const removeTypingBubble = () => {
    setTxFeed(prev => prev.filter(m => !m.isTyping));
  };

  const script = [
    { r: 'b', t: "Hi! This is Bhavik — I was just checking out your website and it looks like you're doing some really interesting work. Am I speaking to the right person?" },
    { r: 'u', t: "Yes, who's this?" },
    { r: 'b', t: `Great. So I noticed {co} is scaling fast. I wanted to understand — how is your team currently handling outbound sales prospecting? Manually, or through some tool?` },
    { r: 'u', t: "Mostly manual right now, it takes a lot of time." },
    { r: 'b', t: "That's exactly what I hear. What if you could automate the entire research-and-dial flow — with personalised context like I have right now for your company? We've helped teams cut that work by 70%." },
    { r: 'u', t: "That sounds interesting, tell me more." },
    { r: 'b', t: "Perfect. Our platform researches your targets, builds context, then runs real voice conversations — like this one. It integrates with your CRM. Would Tuesday work for a 20-minute deeper look?" },
  ];

  const scheduleScriptRef = useRef<number>(0);
  const appStateRef = useRef<string>("idle");

  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  const scheduleScript = () => {
    const sIdx = scheduleScriptRef.current;
    if (sIdx >= script.length) return;
    const next = script[sIdx];
    const delay = sIdx === 0 ? 800 : next.r === 'u' ? 3800 : 4200;

    setTimeout(() => {
      if (appStateRef.current !== 'live') return;
      if (next.r === 'b') {
        addTxBubble({ r: 'b' }, true);
        setTimeout(() => {
          if (appStateRef.current !== 'live') return;
          removeTypingBubble();
          addTxBubble(next);
          scheduleScriptRef.current += 1;
          scheduleScript();
        }, 1800);
      } else {
        addTxBubble(next);
        scheduleScriptRef.current += 1;
        scheduleScript();
      }
    }, delay);
  };

  const startCall = async () => {
    if (!url) return;

    // Normalize URL - auto-prepend https:// if missing
    let normalizedUrl = url.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }

    setCallError("");
    setAppState('prep');
    setThinkStepsActive([]);
    setTxFeed([]);
    setTxMsgCount(0);
    setTargetAmplitude(0);
    scheduleScriptRef.current = 0;

    let tStep = 0;
    const thinkTimer = setInterval(() => {
      pushThinkStep(tStep);
      tStep++;
      if (tStep >= 8) clearInterval(thinkTimer);
    }, 500);

    try {
      // 1. Get Context
      const prepRes = await axios.post('/api/prepare-context', {
        url: normalizedUrl,
        language,
        voice,
        persona: persona
      });

      console.log('Context prepared:', prepRes.data);

      const { prompt, data, sessionConfig } = prepRes.data;
      
      // CRITICAL: Update the UI state with the real company name
      if (data && data.company_name) {
        setCompanyName(data.company_name);
        if (data.industry) setCompanyIndustry(data.industry);
      } else {
        setCompanyName("Unknown Company");
      }

      setAppState('ringing');

      // 2. Get WebSocket URL
      const startRes = await axios.post('/api/start-session', {
        prompt,
        sessionConfig
      });

      const joinUrl = startRes.data.joinUrl;

      // 3. Connect Voice
      if (joinUrl && !joinUrl.includes('simulate')) {
        if (!uvSessionRef.current) {
          uvSessionRef.current = new UltravoxSession();
          uvSessionRef.current.addEventListener('transcripts', () => {
             const txs = uvSessionRef.current?.transcripts;
             if (txs) {
               // Map Ultravox transcripts to our UI format
               const mapped = txs.map((t: Transcript, idx: number) => ({
                 id: idx,
                 r: t.speaker === 'user' ? 'u' : 'b',
                 t: t.text
               }));
               setTxFeed(mapped);
               setTxMsgCount(mapped.length);
             }

          });
          uvSessionRef.current.addEventListener('mic', () => {
             // Change amplitude based on mic/audio activity if supported
             setTargetAmplitude(uvSessionRef.current?.status === 'speaking' ? 0.7 : 0.2);
          });
        }
        await uvSessionRef.current.joinCall(joinUrl);
        setAppState('live');
        setTargetAmplitude(0.7);
        startTimer();
        setTimeout(() => pushThinkStep(8), 200);
        setTimeout(() => pushThinkStep(9), 800);
      } else {
        // Fallback for simulation if no API keys
        setTimeout(() => {
          setAppState('live');
          setTargetAmplitude(0.7);
          startTimer();
          setTimeout(() => pushThinkStep(8), 200);
          setTimeout(() => pushThinkStep(9), 800);
          scheduleScript();
        }, 2300);
      }
    } catch (err: any) {
      console.error("API error", err);
      const errorMsg = err.response?.data?.error || "Connection failed. Please check the URL.";
      setCallError(errorMsg);
      setAppState('idle');
    }
  };

  const endCall = () => {
    setAppState('ended');
    if (timerRef.current) clearInterval(timerRef.current);
    if (uvSessionRef.current) {
      uvSessionRef.current.leaveCall();
      uvSessionRef.current = null;
    }
    setTargetAmplitude(0);

    // Save call data to Supabase
    const transcriptData = txFeed
      .filter((m: any) => !m.isTyping && m.t)
      .map((m: any, i: number) => ({
        speaker: m.r === 'b' ? 'bhavik' : 'user',
        message: m.t,
        timestamp_ms: i * 3000
      }));

    axios.post('/api/save-call', {
      companyUrl: url,
      companyName,
      industry: companyIndustry,
      language,
      voice,
      persona,
      provider: language.includes('Telugu') ? 'sarvam' : 'ultravox',
      durationSeconds: elapsed,
      status: 'completed',
      sentiment: currentSentiment,
      transcript: transcriptData
    }).catch(err => console.warn('Failed to save call log:', err));

    setTimeout(() => {
      setAppState('idle');
    }, 1500);
  };

  const handleCall = () => {
    if (appState === 'idle' || appState === 'ended') startCall();
    else if (appState === 'live') endCall();
  };

  const sentiments = ['Positive', 'Neutral', 'Curious', 'Engaged', 'Warm'];
  const intents = ['Discovery', 'Qualifying', 'Pitching', 'Closing'];
  const currentSentiment = txMsgCount > 0 ? sentiments[Math.min(txMsgCount - 1, sentiments.length - 1)] : '—';
  const currentIntent = txMsgCount >= 4 ? intents[Math.min(Math.floor(txMsgCount / 2), intents.length - 1)] : '—';

  return (
    <div className="shell">
      <div className="topbar">
        <span className="tb-logo">BHAVIK</span>
        <span className="tb-tag">AI VOICE AGENT</span>
        <span className="tb-tag">COLD CALL OS</span>
        <div className="tb-status">
          <div className="tb-dot" style={{ background: appState === 'live' ? 'var(--g)' : appState === 'ringing' || appState === 'prep' ? 'var(--am)' : 'var(--g)' }}></div>
          <span className="tb-label">
            {appState === 'live' ? 'LIVE' : appState === 'ringing' ? 'RINGING' : appState === 'prep' ? 'PROCESSING' : 'STANDBY'}
          </span>
          <span className="tb-ver">v2.0</span>
        </div>
      </div>

      <div className="maingrid">
        <div className="leftcol">
          <div className="card">
            <div className="scanlines"></div>
            <div className="clabel">Target intel</div>

            {callError && (
              <div className="error-msg-box">
                <span className="error-icon">⚠</span>
                {callError}
              </div>
            )}

            <div className="url-row" style={!url && appState === 'prep' ? { borderColor: 'var(--r)' } : {}}>
              <span className="url-pre">https://</span>
              <input
                className="url-in"
                type="text"
                placeholder="company.com"
                autoComplete="off"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <div className="url-scan" title="scan">
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
              </div>
            </div>

            <div className={`co-tag ${companyName ? 'show' : ''}`}>
              <span className="co-tag-label">target ›</span>
              <span className="co-tag-name">{companyName || '—'}</span>
              <span className="co-industry">{companyIndustry || 'detecting…'}</span>
            </div>
          </div>

          <div className="card">
            <div className="scanlines"></div>
            <div className="clabel">Voice config</div>
            <div className="sel-row">
              <div className="sel-wrap">
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option>EN — India</option>
                  <option>HI — Hindi</option>
                  <option>TE — Telugu</option>
                  <option>EN — US</option>
                  <option>AR — Arabic</option>
                </select>
                <span className="sel-arr">▾</span>
              </div>
              <div className="sel-wrap">
                <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                  <option>Male</option>
                  <option>Female</option>
                </select>
                <span className="sel-arr">▾</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="scanlines"></div>
            <div className="clabel">Persona</div>
            <div className="pill-grid">
              {[
                { id: 'PRO', label: 'Professional', key: 'P1' },
                { id: 'FRD', label: 'Friendly', key: 'P2' },
                { id: 'DIR', label: 'Direct', key: 'P3' },
                { id: 'CON', label: 'Consultative', key: 'P4' },
              ].map(p => (
                <div key={p.id} className={`pill ${persona === p.id ? 'on' : ''}`} onClick={() => setPersona(p.id)}>
                  <span className="pill-pip"></span>{p.label}
                  <span className="pill-key">{p.key}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="scanlines"></div>
            <div className="agent-card" style={{ background: 'transparent', border: 'none', padding: 0 }}>
              <div className={`agent-avatar ${appState === 'ringing' ? 'ringing' : appState === 'live' ? 'live' : ''}`}>
                <div className={`avatar-pulse ${appState === 'ringing' ? 'active' : ''}`}></div>
                B
              </div>
              <div className="agent-info">
                <div className="agent-name">Bhavik</div>
                <div className="agent-sub">
                  {appState === 'ended' ? `Call ended · ${formatTime(elapsed)}` : appState === 'prep' ? 'Scraping website…' : appState === 'ringing' ? 'Connecting…' : appState === 'live' ? '' : 'AI Cold Caller · Ready'}
                </div>
                <div className="agent-timer" style={{ display: appState === 'live' ? 'block' : 'none' }}>{formatTime(elapsed)}</div>
              </div>
            </div>
          </div>

          <button
            className={`callbtn ${appState === 'idle' || appState === 'ended' ? 'idle' : appState === 'live' ? 'active' : 'prep'}`}
            onClick={handleCall}
          >
            <div className="callbtn-sweep"></div>
            <svg className="callbtn-icon" fill="currentColor" viewBox="0 0 24 24"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1-9.4 0-17-7.6-17-17 0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z" /></svg>
            <span>{appState === 'idle' || appState === 'ended' ? 'INITIATE CALL' : appState === 'live' ? 'END CALL' : appState === 'ringing' ? 'RINGING…' : 'ANALYSING…'}</span>
          </button>
        </div>

        <div className="rightcol">
          <div className="scope-card">
            <div className="scanlines"></div>
            <div className="scope-hdr">
              <span className="scope-title">Audio waveform</span>
              <span className="scope-badge">
                {appState === 'live' ? 'LIVE' : appState === 'prep' || appState === 'ringing' ? 'PROCESSING' : 'IDLE'}
              </span>
            </div>
            <canvas ref={canvasRef} className="scope-canvas"></canvas>

            <div className={`connect-overlay ${appState === 'ringing' ? 'show' : ''}`}>
              <div className="connect-ring1"></div>
              <div className="connect-ring2"></div>
              <div className="connect-ring3"></div>
              <div className="connect-txt">CONNECTING TO</div>
              <div className="connect-company">{companyName || 'Company'}</div>
            </div>
          </div>

          <div className="think-card">
            <div className="scanlines"></div>
            <div className="think-hdr">
              <svg width="8" height="8" viewBox="0 0 8 8" fill="var(--b)"><circle cx="4" cy="4" r="4" /></svg>
              <span className="think-title">AI process stream</span>
            </div>
            <div className="think-feed">
              {thinkStepsActive.length === 0 ? (
                <div className="think-line" style={{ color: 'var(--dim)' }}>
                  <span className="think-sym" style={{ color: 'var(--dim)' }}>_</span>
                  <span>awaiting input…</span>
                </div>
              ) : (
                thinkStepsActive.map((step, i) => (
                  <div key={i} className={`think-line ${step[2]}`}>
                    <span className="think-sym" style={{ color: step[2] === 'done' ? 'var(--g3)' : step[2] === 'active' ? 'var(--b)' : 'var(--dim)' }}>{step[0]}</span>
                    <span>{step[1]}{step[2] === 'active' && <span className="think-cursor"></span>}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="tx-card">
            <div className="scanlines"></div>
            <div className="tx-hdr">
              <span className="tx-title">Live transcript</span>
              <span className="tx-count">{txMsgCount} msgs</span>
            </div>
            <div className="tx-feed">
              {txFeed.length === 0 ? (
                <div className="empty-tx">
                  <div className="empty-ring">
                    <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                  </div>
                  <span className="empty-t">transcript will stream here</span>
                </div>
              ) : (
                txFeed.map((msg) => {
                  if (msg.isTyping) {
                    return (
                      <div key={msg.id} className="bubble">
                        <div className="bav b">B</div>
                        <div className="bmeta">
                          <div className="bname">BHAVIK</div>
                          <div className="typing-b">
                            <div className="tdot"></div><div className="tdot"></div><div className="tdot"></div>
                          </div>
                        </div>
                      </div>
                    )
                  }
                  const isBhav = msg.r === 'b';
                  const text = (msg.t || "").replace('{co}', companyName || 'your company');
                  return (
                    <div key={msg.id} className={`bubble ${!isBhav ? 'user' : ''}`}>
                      <div className={`bav ${isBhav ? 'b' : 'u'}`}>{isBhav ? 'B' : 'U'}</div>
                      <div className="bmeta">
                        <div className="bname">{isBhav ? 'BHAVIK' : 'YOU'}</div>
                        <div className="btext">{text}</div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="statsrow">
            <div className="stat-box">
              <div className="stat-val green">{currentSentiment}</div>
              <div className="stat-label">sentiment</div>
            </div>
            <div className="stat-box">
              <div className="stat-val blue">{txMsgCount}</div>
              <div className="stat-label">turns</div>
            </div>
            <div className="stat-box">
              <div className="stat-val amber">{currentIntent}</div>
              <div className="stat-label">intent</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{formatTime(elapsed)}</div>
              <div className="stat-label">duration</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
