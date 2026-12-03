'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Video, Phone, MessageSquare, Check, X, Calendar, Lock } from 'lucide-react';

export default function AdminDashboard() {
  const [authenticated, setAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [requests, setRequests] = useState([]);
  const [activeRoomUrl, setActiveRoomUrl] = useState(null);

  // Per-request custom messages & reschedule slots
  const [customMessages, setCustomMessages] = useState({});
  const [rescheduleSlots, setRescheduleSlots] = useState({});
  const [loadingId, setLoadingId] = useState(null);

  const handleLogin = (e) => {
    e.preventDefault();
    if (passcode === process.env.NEXT_PUBLIC_ADMIN_PASSCODE) {
      setAuthenticated(true);
    } else {
      alert('Incorrect passcode');
    }
  };

  const fetchRequests = async () => {
    const { data } = await supabase
      .from('requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setRequests(data);
  };

  useEffect(() => {
    if (!authenticated) return;
    fetchRequests();

    const channel = supabase
      .channel('admin-queue')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'requests' },
        () => {
          fetchRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authenticated]);

  // Approve and launch private call/chat room
  const handleApprove = async (req) => {
    setLoadingId(req.id);
    try {
      const res = await fetch('/api/create-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelType: req.channel_type }),
      });
      const { url } = await res.json();

      await supabase
        .from('requests')
        .update({
          status: 'approved',
          room_url: url,
          host_message: customMessages[req.id] || 'Approved! Connecting now...',
        })
        .eq('id', req.id);

      setActiveRoomUrl(url);
    } finally {
      setLoadingId(null);
    }
  };

  // Send Reschedule Message
  const handleReschedule = async (req) => {
    setLoadingId(req.id);
    const msg =
      customMessages[req.id] ||
      "Thank you for reaching out. I'm currently unavailable to take this call right now, let's reschedule.";
    const slot = rescheduleSlots[req.id] || 'Tomorrow at 4:00 PM PST';

    await supabase
      .from('requests')
      .update({
        status: 'rescheduled',
        host_message: msg,
        reschedule_slot: slot,
      })
      .eq('id', req.id);

    setLoadingId(null);
  };

  // Decline Request
  const handleDecline = async (req) => {
    setLoadingId(req.id);
    const msg =
      customMessages[req.id] ||
      'Thank you for your support, unable to connect at this time.';

    await supabase
      .from('requests')
      .update({
        status: 'declined',
        host_message: msg,
      })
      .eq('id', req.id);

    setLoadingId(null);
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm border border-zinc-800 bg-zinc-900/60 p-6 rounded-2xl space-y-4">
          <div className="flex items-center gap-2 text-zinc-200 font-semibold">
            <Lock className="w-5 h-5 text-emerald-400" />
            <span>Host Private Access</span>
          </div>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter Host Passcode"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2.5 text-white"
          />
          <button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-lg">
            Unlock Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Host Control Dashboard</h1>
          <p className="text-zinc-400 text-sm">Approve live calls, send reschedule notes, or manage the queue.</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
          Live Queue Active
        </span>
      </div>

      {/* Active Call Window on Host Screen */}
      {activeRoomUrl && (
        <div className="space-y-3 border border-emerald-500/40 bg-zinc-900 p-4 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-emerald-400">Live Session Window</span>
            <button
              onClick={() => setActiveRoomUrl(null)}
              className="text-xs bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded-lg"
            >
              Close Session
            </button>
          </div>
          <div className="w-full h-[550px] rounded-xl overflow-hidden bg-black">
            <iframe
              src={activeRoomUrl}
              allow="camera; microphone; fullscreen; speaker; display-capture"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* Incoming Requests List */}
      <div className="space-y-4">
        {requests.length === 0 && (
          <p className="text-zinc-500 text-center py-12">No incoming requests yet.</p>
        )}

        {requests.map((req) => (
          <div key={req.id} className="border border-zinc-800 bg-zinc-900/50 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                {req.channel_type === 'video' && <Video className="w-5 h-5 text-emerald-400" />}
                {req.channel_type === 'voice' && <Phone className="w-5 h-5 text-blue-400" />}
                {req.channel_type === 'chat' && <MessageSquare className="w-5 h-5 text-purple-400" />}
                <div>
                  <h3 className="font-semibold text-white">{req.fan_name}</h3>
                  <p className="text-xs text-zinc-400">{req.fan_email} • Requested: {req.requested_time}</p>
                </div>
              </div>
              <span className="text-xs uppercase px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-300 font-medium">
                Status: {req.status}
              </span>
            </div>

            {req.fan_note && (
              <p className="text-sm text-zinc-300 bg-zinc-950 p-3 rounded-lg border border-zinc-800/80">
                "{req.fan_note}"
              </p>
            )}

            {/* Host Response & Reschedule Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <input
                type="text"
                placeholder="Write a personal message to display on their screen..."
                value={customMessages[req.id] || ''}
                onChange={(e) => setCustomMessages({ ...customMessages, [req.id]: e.target.value })}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Reschedule time (e.g., Friday at 5 PM PST)"
                value={rescheduleSlots[req.id] || ''}
                onChange={(e) => setRescheduleSlots({ ...rescheduleSlots, [req.id]: e.target.value })}
                className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                disabled={loadingId === req.id}
                onClick={() => handleApprove(req)}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                <Check className="w-4 h-4" /> Approve & Connect
              </button>

              <button
                disabled={loadingId === req.id}
                onClick={() => handleReschedule(req)}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                <Calendar className="w-4 h-4" /> Send Reschedule Message
              </button>

              <button
                disabled={loadingId === req.id}
                onClick={() => handleDecline(req)}
                className="flex items-center gap-1.5 bg-zinc-800 hover:bg-red-600/80 text-zinc-200 text-sm font-medium px-4 py-2 rounded-lg transition"
              >
                <X className="w-4 h-4" /> Decline
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}