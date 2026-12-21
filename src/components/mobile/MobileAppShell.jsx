"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { DEFAULT_FITNESS_STATE } from "@/lib/mobileDefaults";
import { minBookableDateIST } from "@/lib/validateSlots";
import { formatPrice } from "@/lib/packages";
import {
  GLASS_PALETTE,
  MOBILE_IMAGES,
  doesVideoBelongToTrainer,
} from "./theme";
import WelcomeScreen from "./WelcomeScreen";
import HomeScreen from "./HomeScreen";
import WorkoutsScreen from "./WorkoutsScreen";
import ScheduleScreen from "./ScheduleScreen";
import BmiScreen from "./BmiScreen";
import ProfileScreen from "./ProfileScreen";
import MobileBottomNav from "./MobileBottomNav";
import MobileModals from "./MobileModals";
import MobileGuide, { GUIDE_KEY } from "./MobileGuide";
import { itemsFor, todayIST, weekKey, weekStats, weekSteps } from "@/lib/scheduleUtils";

const LOCAL_STORAGE_KEY = "kpwellora_mobile_fitness_v1";
const ONBOARDED_KEY = "kpwellora_mobile_onboarded_v1";

const VALID_SCREENS = new Set(["welcome", "home", "workouts", "bmi", "schedule", "profile"]);

export default function MobileAppShell({
  initialPackages = [],
  initialVideos = [],
  initialTrainers = [],
  whatsappNumber = "",
}) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const isLoggedIn = status === "authenticated";
  const p = GLASS_PALETTE;

  const [screen, setScreen] = useState("home");
  const [fitness, setFitness] = useState(DEFAULT_FITNESS_STATE);
  const [bookings, setBookings] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [latestLead, setLatestLead] = useState(null);
  const [deviceBooking, setDeviceBooking] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsDismissed, setNotificationsDismissed] = useState(false);

  const [modal, setModal] = useState(null);
  const [activeExercise, setActiveExercise] = useState(null);
  const [selectedTrainer, setSelectedTrainer] = useState(null);
  const [workoutTrainerId, setWorkoutTrainerId] = useState("");
  const [bookDateHint, setBookDateHint] = useState("");
  const saveTimerRef = useRef(null);
  const pendingPatchRef = useRef({});

  const lowestDemoPrice = useMemo(() => {
    const demoPkgs = initialPackages.filter((pk) => pk.type === "demo");
    const prices = (demoPkgs.length > 0 ? demoPkgs : initialPackages)
      .map((pk) => Number(pk.price))
      .filter((n) => Number.isFinite(n) && n > 0);
    return prices.length > 0 ? Math.min(...prices) : 399;
  }, [initialPackages]);

  // Load persisted fitness state, initial screen (?tab= or first-time welcome), and real user data
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const params = new URLSearchParams(window.location.search);
        const requestedTab = params.get("tab");
        if (requestedTab && VALID_SCREENS.has(requestedTab)) {
          setScreen(requestedTab);
        } else if (!isLoggedIn && !localStorage.getItem(ONBOARDED_KEY)) {
          setScreen("welcome");
        }
      } catch {}

      if (isLoggedIn) {
        try {
          const [fitRes, notifRes] = await Promise.all([
            fetch("/api/mobile/fitness"),
            fetch("/api/notifications"),
          ]);
          if (fitRes.ok && !cancelled) {
            const data = await fitRes.json();
            if (data.fitness) setFitness(data.fitness);
            setBookings(Array.isArray(data.bookings) ? data.bookings : []);
            setEnrollment(data.enrollment || null);
            setLatestLead(data.latestLead || null);
          }
          if (notifRes.ok && !cancelled) {
            const nData = await notifRes.json();
            setNotifications(Array.isArray(nData.items) ? nData.items : []);
            setUnreadCount(Number(nData.unread || 0));
          }
        } catch {}
      } else {
        try {
          const res = await fetch("/api/mobile/fitness");
          if (res.ok && !cancelled) {
            const data = await res.json();
            setDeviceBooking(data.deviceBooking || null);
          }
        } catch {}
        try {
          const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (saved && !cancelled) {
            const parsed = JSON.parse(saved);
            setFitness((prev) => ({ ...prev, ...parsed }));
          }
        } catch {}
      }
    }

    if (status !== "loading") {
      hydrate();
    }

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, status]);

  const persistFitnessPatch = (patch) => {
    setFitness((prev) => {
      const next = { ...prev, ...patch };
      if (!isLoggedIn) {
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    if (isLoggedIn) {
      pendingPatchRef.current = { ...pendingPatchRef.current, ...patch };
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const merged = pendingPatchRef.current;
        pendingPatchRef.current = {};
        fetch("/api/mobile/fitness", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(merged),
        }).catch(() => {});
      }, 300);
    }
  };

  const finishOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDED_KEY, "1");
    } catch {}
    setScreen("home");
  };

  const handleOpenBook = (dateHint = "") => {
    const cleanDate = typeof dateHint === "string" ? dateHint.trim() : "";
    const minDate = minBookableDateIST();
    if (cleanDate && cleanDate >= minDate) {
      setBookDateHint(cleanDate);
      router.push(`/book-demo?date=${encodeURIComponent(cleanDate)}`);
    } else {
      router.push("/book-demo");
    }
  };

  const handleToggleReminder = () => {
    persistFitnessPatch({ scheduledReminder: !fitness.scheduledReminder });
  };

  const handleToggleChecklist = (idx) => {
    const today = todayIST();
    const updated = (fitness.checklist || []).map((item, i) => {
      if (i !== idx) return item;
      const dates = item.doneDates || [];
      const done = !dates.includes(today);
      return { ...item, done, doneDates: done ? [...dates, today] : dates.filter((d) => d !== today) };
    });
    persistFitnessPatch({ checklist: updated });
  };

  const handleAddChecklistItem = ({ label, mins, repeat, date }) => {
    const item = { label, mins, repeat, date, doneDates: [], done: false };
    persistFitnessPatch({ checklist: [...(fitness.checklist || []), item] });
  };

  const handleRemoveChecklistItem = (idx) => {
    persistFitnessPatch({ checklist: (fitness.checklist || []).filter((_, i) => i !== idx) });
  };

  const handleAddSteps = () => {
    persistFitnessPatch({ stepsCurrent: Math.min(100000, weekSteps(fitness) + 1000), stepsWeek: weekKey() });
  };

  const handleRequested = (id, type) => {
    setBookings((list) => list.map((b) => (b.id === id ? { ...b, requested: type } : b)));
  };

  const handleSendChat = (text) => {
    const lower = text.toLowerCase();
    let reply =
      "Got it! Our coaching coordination team has noted your message — tap WhatsApp above for instant help.";
    if (lower.includes("price") || lower.includes("package") || lower.includes("cost") || lower.includes("fee")) {
      reply = `In-home trial demos start at ${formatPrice(
        lowestDemoPrice
      )}. Tap "Book Demo" on Home or Schedule to view all plans and pick a time slot.`;
    } else if (lower.includes("shift") || lower.includes("time") || lower.includes("reschedule")) {
      reply =
        "No problem — you can pick preferred next-day slots when booking, or message our coordinator directly on WhatsApp to adjust your visit.";
    } else if (lower.includes("ready") || lower.includes("mat")) {
      reply =
        "Awesome! Keep water and a yoga mat ready — your coach will check posture and flexibility step by step.";
    }

    const nextMessages = [
      ...(fitness.chatMessages || []),
      { from: "user", text },
      { from: "coach", text: reply },
    ];
    persistFitnessPatch({ chatMessages: nextMessages });
  };

  const handleCompleteExercise = () => {
    persistFitnessPatch({
      workoutMinutes: (fitness.workoutWeek === weekKey() ? Number(fitness.workoutMinutes) || 0 : 0) + 15,
      workoutWeek: weekKey(),
    });
  };

  const handleMarkNotificationsRead = async () => {
    setUnreadCount(0);
    setNotificationsDismissed(true);
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {}
  };

  const openTimerFor = (exercise) => {
    setActiveExercise(exercise || { title: "Core Workout" });
    setModal("timer");
  };

  const nextBooking =
    bookings.find((b) => b.status === "Confirmed") || bookings[0] || null;

  const assignedTrainer = useMemo(() => {
    const bookedName =
      nextBooking?.trainerName ||
      (enrollment?.status === "Active" ? enrollment.trainerName : "");
    if (!bookedName) return null;
    const matched = initialTrainers.find(
      (t) =>
        t.name &&
        t.name.trim().toLowerCase() === bookedName.trim().toLowerCase()
    );
    if (matched) return matched;
    return {
      id: "assigned",
      name: bookedName,
      specialization:
        nextBooking?.packageName ||
        enrollment?.packageName ||
        "In-Home Training",
      photo: initialTrainers[0]?.photo || MOBILE_IMAGES.coach,
    };
  }, [nextBooking, enrollment, initialTrainers]);

  const primaryCoach = assignedTrainer ||
    initialTrainers[0] || {
      id: "coach-neha",
      name: "Neha Sharma",
      specialization: "Yoga & Mobility",
      photo: MOBILE_IMAGES.coach,
    };

  const selectedTrainerVideos = useMemo(() => {
    if (!selectedTrainer) return [];
    return initialVideos.filter((v) =>
      doesVideoBelongToTrainer(selectedTrainer, v)
    );
  }, [selectedTrainer, initialVideos]);

  const openTrainerSheet = (trainer) => {
    setSelectedTrainer(trainer);
    setModal("trainer");
  };

  const userName = session?.user?.name || "KP Wellora Athlete";

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-x-clip select-none md:hidden"
      style={{
        background: `radial-gradient(circle at 80% 10%, rgba(255,255,255,0.06), transparent 45%), ${p.bg}`,
        color: p.text,
      }}
    >
      {/* Ambient Blurred Glow Orbs Behind Glass Cards */}
      <div
        className="pointer-events-none fixed -top-12 -right-14 h-64 w-64 rounded-full opacity-35 blur-3xl"
        style={{ background: p.orb1 }}
      />
      <div
        className="pointer-events-none fixed top-72 -left-16 h-60 w-60 rounded-full opacity-25 blur-3xl"
        style={{ background: p.orb2 }}
      />

      {/* Scrollable Screen Body */}
      <div
        className={`relative z-10 flex-1 ${
          screen === "welcome" ? "" : "pb-24"
        }`}
      >
        {screen === "welcome" && (
          <WelcomeScreen
            lowestDemoPrice={lowestDemoPrice}
            onStartTraining={finishOnboarding}
            onOpenBook={() => handleOpenBook()}
          />
        )}

        {screen === "home" && (
          <HomeScreen
            userName={userName}
            userPhoto={session?.user?.image || ""}
            fitness={{ ...fitness, ...weekStats(fitness), checklist: itemsFor(fitness.checklist) }}
            assignedTrainer={assignedTrainer}
            trainers={initialTrainers}
            videos={initialVideos}
            featuredWorkout={initialVideos[0] || null}
            nextBooking={nextBooking}
            unreadCount={unreadCount}
            notificationsDismissed={notificationsDismissed}
            onNavigate={setScreen}
            onOpenModal={(type) =>
              type === "book" ? handleOpenBook() : setModal(type)
            }
            onSelectTrainer={openTrainerSheet}
            onToggleReminder={handleToggleReminder}
          />
        )}

        {screen === "workouts" && (
          <WorkoutsScreen
            videos={initialVideos}
            trainers={initialTrainers}
            coachName={primaryCoach.name}
            trainerFilterId={workoutTrainerId}
            onTrainerFilterChange={setWorkoutTrainerId}
            onStartTimer={openTimerFor}
            onViewTrainer={openTrainerSheet}
            myTrainerId={
              nextBooking?.trainerId ||
              (enrollment?.status === "Active" ? enrollment.trainerId : "")
            }
          />
        )}

        {screen === "schedule" && (
          <ScheduleScreen
            fitness={fitness}
            bookings={bookings}
            goal={latestLead?.goal}
            whatsappNumber={whatsappNumber}
            onRequested={handleRequested}
            onSetStepsGoal={(stepsGoal) => persistFitnessPatch({ stepsGoal })}
            onOpenBook={handleOpenBook}
            onStartTimer={openTimerFor}
            onToggleChecklist={handleToggleChecklist}
            onAddChecklistItem={handleAddChecklistItem}
            onRemoveChecklistItem={handleRemoveChecklistItem}
            onAddSteps={handleAddSteps}
          />
        )}

        {screen === "bmi" && (
          <BmiScreen
            heightCm={fitness.heightCm}
            weightKg={fitness.weightKg}
            lowestDemoPrice={lowestDemoPrice}
            onChangeBodyMetrics={persistFitnessPatch}
            onOpenBook={() => handleOpenBook()}
          />
        )}

        {screen === "profile" && (
          <ProfileScreen
            isLoggedIn={isLoggedIn}
            user={session?.user || null}
            enrollment={enrollment}
            latestLead={isLoggedIn ? latestLead : deviceBooking?.latestLead || null}
            nextBooking={isLoggedIn ? nextBooking : deviceBooking?.nextBooking || null}
            lowestDemoPrice={lowestDemoPrice}
            onOpenBook={() => handleOpenBook()}
            onOpenChat={() => setModal("chat")}
            onReplayWelcome={() => {
              try {
                localStorage.removeItem(GUIDE_KEY);
              } catch {}
              setScreen("welcome");
            }}
          />
        )}
      </div>

      {/* Frosted Bottom Navigation Bar */}
      {screen !== "welcome" && (
        <MobileBottomNav activeTab={screen} onSelectTab={setScreen} />
      )}

      {screen !== "welcome" && <MobileGuide />}

      {/* In-App Modal Bottom Sheets */}
      <MobileModals
        key={`${modal || "closed"}-${activeExercise?.id || activeExercise?.title || ""}-${selectedTrainer?.id || ""}-${bookDateHint}`}
        modal={modal}
        activeExercise={activeExercise}
        onClose={() => setModal(null)}
        notifications={notifications}
        unreadCount={unreadCount}
        notificationsDismissed={notificationsDismissed}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        onDismissNotifications={() => setNotificationsDismissed(true)}
        coachName={primaryCoach.name}
        coachPhoto={primaryCoach.photo}
        chatMessages={fitness.chatMessages || []}
        onSendChat={handleSendChat}
        whatsappNumber={whatsappNumber}
        packages={initialPackages}
        defaultBookDate={bookDateHint}
        onCompleteExercise={handleCompleteExercise}
        selectedTrainer={selectedTrainer}
        trainerVideos={selectedTrainerVideos}
        onStartTimer={openTimerFor}
        onOpenBookModal={() => handleOpenBook()}
        onOpenChatModal={() => setModal("chat")}
        isLoggedIn={isLoggedIn}
      />
    </div>
  );
}
