import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import NrimoTracker, { type Ritual } from "@/components/NrimoTracker";
import { useAuth } from "@/hooks/useAuth";
import { fetchChat, fetchMoods, fetchVoiceHistory } from "@/lib/history";
import {
  activityStreak, alerts, breathKey, dailyScores, dateKey, greetingFor, MOODS, timeAgo, trackerMessage,
} from "@/lib/insights";
import { useWeather } from "@/lib/weather";

/** Nrimo Tracker yang tersambung ke data asli pengguna */
const NrimoTrackerLive = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const weather = useWeather();
  const today = dateKey(new Date());

  const voicesQ = useQuery({ queryKey: ["voice-history"], queryFn: () => fetchVoiceHistory(70) });
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });
  const chatQ = useQuery({ queryKey: ["chat-recent"], queryFn: () => fetchChat(40) });

  const voices = useMemo(() => voicesQ.data?.data ?? [], [voicesQ.data]);
  const moods = useMemo(() => moodsQ.data?.data ?? [], [moodsQ.data]);
  const chats = useMemo(() => chatQ.data?.data ?? [], [chatQ.data]);

  const data = useMemo(() => {
    const voiceDates = new Set(voices.map((v) => dateKey(new Date(v.created_at))));
    const chatDates = new Set(chats.filter((c) => c.role === "user" && c.created_at).map((c) => dateKey(new Date(c.created_at!))));
    const moodToday = moods.find((m) => m.entry_date === today) ?? null;
    const breathDone = localStorage.getItem(breathKey(today)) === "1";

    const active = new Set<string>([...voiceDates, ...chatDates, ...moods.map((m) => m.entry_date)]);
    if (breathDone) active.add(today);

    const latest = voices.at(-1);
    const concern = alerts(voices, moods).some((a) => a.level !== "info");
    return {
      moodToday,
      done: { mood: !!moodToday, voice: voiceDates.has(today), breath: breathDone, chat: chatDates.has(today) },
      streak: activityStreak(active),
      lastVoice: latest
        ? { label: latest.mood_label ?? (latest.emotion_label ? `Kesan ${latest.emotion_label}` : "Terekam"), ago: timeAgo(latest.created_at) }
        : null,
      last7: dailyScores(voices, moods, 7).map((d) => d.score),
      concern,
    };
  }, [voices, moods, chats, today]);

  const rituals: Ritual[] = [
    {
      key: "mood", label: "Catat mood", emoji: "😊", done: data.done.mood,
      onClick: () => document.getElementById("mood-checkin")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    },
    { key: "voice", label: "Rekam suara", emoji: "🎙️", done: data.done.voice, onClick: () => navigate("/voice") },
    { key: "breath", label: "Latihan napas", emoji: "🫁", done: data.done.breath, onClick: () => navigate("/medical-focus") },
    { key: "chat", label: "Ngobrol AMARTA", emoji: "💬", done: data.done.chat, onClick: () => navigate("/chat") },
  ];
  const doneCount = rituals.filter((r) => r.done).length;
  const greet = greetingFor();
  const firstName = user?.user_metadata?.full_name?.split(" ")[0];

  return (
    <NrimoTracker
      greeting={firstName ? `${greet.text}, ${firstName}` : greet.text}
      isNight={greet.isNight}
      weather={weather.state}
      onRequestWeather={weather.request}
      rituals={rituals}
      streak={data.streak}
      todayMood={data.moodToday ? { emoji: MOODS[data.moodToday.mood].emoji, label: MOODS[data.moodToday.mood].label } : null}
      lastVoice={data.lastVoice}
      last7={data.last7}
      message={trackerMessage(doneCount, rituals.length, data.concern)}
      onOpenTrends={() => navigate("/resilience")}
    />
  );
};

export default NrimoTrackerLive;
