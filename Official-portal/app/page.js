'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { Video, Phone, MessageSquare, ShieldCheck, Camera, Mic, Clock, CheckCircle, XCircle, Calendar } from 'lucide-react';

export default function FanPortal() {
  const [step, setStep] = useState('select'); // 'select' | 'hardware' | 'waiting' | 'connected'
  const [channelType, setChannelType] = useState('video');
  const [fanName, setFanName] = useState('');
  const [fanEmail, setFanEmail] = useState('');
  const [requestedTime, setRequestedTime] = useState('Live Now');
  const [fanNote, setFanNote] = useState('');
  
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [requestId, setRequestId] = useState(null);
  const [requestData, setRequestData] = useState(null);

  // Enable Webcam and Microphone for preview
  const enableDevices = async () => {
    setMediaError('');
    try {
      const constraints = {
        video: channelType === 'video',
        audio: channelType === 'video' || channelType === 'voice',
      };

      if (!constraints.video && !constraints.audio) {
        setMediaReady(true);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current && constraints.video) {
        videoRef.current.srcObject = stream;
      }
      setMediaReady(true);
    } catch (err) {
      setMediaError('Permission denied. Please allow camera and microphone access in your browser settings to continue.');
    }
  };

  // Stop local preview stream when entering the live Daily room so Daily can use the camera
  const stopLocalPreview = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
  };

  // Submit request to Supabase
  const submitRequest = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase
      .from('requests')
      .insert([
        {
          fan_name: fanName,
          fan_email: fanEmail,
          channel_type: channelType,
          requested_time: requestedTime,
          fan_note: fanNote,
          status: 'waiting',
        },
      ])
      .select()
      .single();

    if (!error && data) {
      setRequestId(data.id);
      setRequestData(data);
      setStep('waiting');
    }
  };

  // Listen in real-time for Keanu's response (Approve, Decline, or Reschedule)
  useEffect(() => {
    if (!requestId) return;

    const channel = supabase
      .channel(`request-${requestId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'requests',
          filter: `id=eq.${requestId}`,
        },
        (payload) => {
          const updated = payload.new;
          setRequestData(updated);
          if (updated.status === 'approved' && updated.room_url) {
            stopLocalPreview();
            setStep('connected');
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [requestId]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {/* Official Anti-Imposter Header */}
      <div className="border border-zinc-800 bg-zinc-900/60 rounded-2xl p-6 mb-8">
        <div className="flex items-center gap-3 text-emerald-400 mb-2">
          <ShieldCheck className="w-6 h-6" />
          <span className="text-sm font-semibold uppercase tracking-wider">Verified Official Portal</span>
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Official Direct Communication Hub</h1>
        <p className="text-zinc-400 text-sm leading-relaxed">
          Keanu Reeves does not maintain personal accounts on Instagram, Facebook, X, TikTok, or Telegram. 
          This private portal is the sole authorized channel for verified fan requests.
        </p>
      </div>

      {/* STEP 1: Choose Channel & Enter Details */}
      {step === 'select' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (channelType === 'chat') {
              submitRequest(e);
            } else {
              setStep('hardware');
            }
          }}
          className="border border-zinc-800 bg-zinc-900/40 rounded-2xl p-6 space-y-6"
        >
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-3">1. Select Connection Type</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'video', label: 'Video Call', icon: Video },
                { id: 'voice', label: 'Voice Call', icon: Phone },
                { id: 'chat', label: 'Live Chat', icon: MessageSquare },
              ].map((item) => {
                const Icon = item.icon;
                const active = channelType === item.id;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => setChannelType(item.id)}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    <Icon className="w-6 h-6 mb-2" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1">Your Name</label>
              <input
                required
                type="text"
                value={fanName}
                onChange={(e) => setFanName(e.target.value)}
                placeholder="Jane Doe"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1">Email Address</label>
              <input
                required
                type="email"
                value={fanEmail}
                onChange={(e) => setFanEmail(e.target.value)}
                placeholder="jane@example.com"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1">Preferred Time</label>
            <select
              value={requestedTime}
              onChange={(e) => setRequestedTime(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="Live Now">Live Now (Enter Waiting Queue)</option>
              <option value="Today - Evening">Today - Evening</option>
              <option value="Tomorrow - Afternoon">Tomorrow - Afternoon</option>
              <option value="Next Available Window">Next Available Window</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1">Brief Note (Optional)</label>
            <textarea
              rows={2}
              value={fanNote}
              onChange={(e) => setFanNote(e.target.value)}
              placeholder="Say hello or share what tour stop you attended..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition"
          >
            {channelType === 'chat' ? 'Enter Waiting Room' : 'Continue to Camera & Mic Check'}
          </button>
        </form>
      )}

      {/* STEP 2: Enable Webcam & Microphone */}
      {step === 'hardware' && (
        <div className="border border-zinc-800 bg-zinc-900/40 rounded-2xl p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white">Enable Camera & Microphone</h2>
          <p className="text-zinc-400 text-sm">
            Before entering the waiting room, please enable your {channelType === 'video' ? 'webcam and microphone' : 'microphone'} so you are ready if your request is approved.
          </p>

          {channelType === 'video' && (
            <div className="aspect-video bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden flex items-center justify-center relative">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              {!mediaReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-500">
                  <Camera className="w-10 h-10 mb-2" />
                  <span className="text-sm">Camera preview is currently off</span>
                </div>
              )}
            </div>
          )}

          {channelType === 'voice' && mediaReady && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-3 text-emerald-400">
              <Mic className="w-5 h-5" />
              <span className="text-sm font-medium">Microphone enabled and ready.</span>
            </div>
          )}

          {mediaError && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
              {mediaError}
            </div>
          )}

          <div className="flex gap-3">
            {!mediaReady ? (
              <button
                type="button"
                onClick={enableDevices}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold py-3 rounded-xl transition"
              >
                Enable {channelType === 'video' ? 'Webcam & Microphone' : 'Microphone'}
              </button>
            ) : (
              <button
                type="button"
                onClick={submitRequest}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition"
              >
                Join Waiting Room & Request Approval
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 3: Live Waiting Lobby (Updates Automatically) */}
      {step === 'waiting' && requestData && (
        <div className="border border-zinc-800 bg-zinc-900/40 rounded-2xl p-8 text-center space-y-6">
          {requestData.status === 'waiting' && (
            <>
              <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 animate-pulse">
                <Clock className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white">Please Hold — Awaiting Approval</h2>
              <p className="text-zinc-300 max-w-md mx-auto">
                {requestData.host_message}
              </p>
              <div className="text-xs text-zinc-500 uppercase tracking-wider">
                Requested Mode: {requestData.channel_type} • Keep this tab open
              </div>
            </>
          )}

          {requestData.status === 'rescheduled' && (
            <>
              <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center mx-auto text-blue-400">
                <Calendar className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white">Reschedule Message Received</h2>
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 max-w-md mx-auto text-left space-y-2">
                <p className="text-sm text-zinc-300">"{requestData.host_message}"</p>
                {requestData.reschedule_slot && (
                  <p className="text-sm font-semibold text-blue-400">
                    Proposed New Time: {requestData.reschedule_slot}
                  </p>
                )}
              </div>
            </>
          )}

          {requestData.status === 'declined' && (
            <>
              <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
                <XCircle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white">Request Declined</h2>
              <p className="text-zinc-300 max-w-md mx-auto">{requestData.host_message}</p>
            </>
          )}
        </div>
      )}

      {/* STEP 4: Approved Live Video / Voice / Chat Room */}
      {step === 'connected' && requestData?.room_url && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 rounded-xl">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium">
              <CheckCircle className="w-5 h-5" />
              <span>Connected — Private Session Active</span>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded-lg border border-zinc-700"
            >
              Leave Call
            </button>
          </div>
          <div className="w-full h-[600px] rounded-2xl overflow-hidden border border-zinc-800 bg-black">
            <iframe
              src={requestData.room_url}
              allow="camera; microphone; fullscreen; speaker; display-capture"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
}