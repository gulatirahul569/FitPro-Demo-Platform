"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2, X } from "lucide-react";

const POLL_MS = 60 * 1000;

function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));

  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;

  return `${Math.floor(seconds / 86400)} d ago`;
}

// The bell in the top bar of the sales, trainer and admin areas.
// It checks for new alerts every minute (only while the tab is visible) and loads the
// list when opened.
export default function NotificationBell() {
  const router = useRouter();
  const boxRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshCount = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?count=1", { cache: "no-store" });

      if (res.ok) {
        const data = await res.json();
        setUnread(data.unread || 0);
      }
    } catch {
      // A missed check is fine, the next one will catch up.
    }
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });

      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setUnread(data.unread || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // First check right after the page appears, then once a minute.
    const first = setTimeout(refreshCount, 0);

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refreshCount();
    }, POLL_MS);

    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refreshCount]);

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;

    function onClick(event) {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    }

    document.addEventListener("mousedown", onClick);

    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);

    if (next) loadList();
  }

  async function markRead(payload) {
    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Not critical.
    }
  }

  async function openItem(item) {
    setOpen(false);

    if (item.unread) {
      setItems((list) => list.map((i) => (i._id === item._id ? { ...i, unread: false } : i)));
      setUnread((n) => Math.max(0, n - 1));
      markRead({ id: item._id });
    }

    if (item.href) router.push(item.href);
  }

  async function markAll() {
    setItems((list) => list.map((i) => ({ ...i, unread: false })));
    setUnread(0);
    markRead({ all: true });
  }

  // Delete from this person's bell. Shown immediately; if the server says no,
  // the list is loaded again so the screen matches reality.
  async function remove(item) {
    setItems((list) => list.filter((i) => i._id !== item._id));

    if (item.unread) setUnread((n) => Math.max(0, n - 1));

    try {
      const res = await fetch(`/api/notifications?id=${encodeURIComponent(item._id)}`, {
        method: "DELETE",
      });

      if (!res.ok) loadList();
    } catch {
      loadList();
    }
  }

  async function clearAll() {
    if (items.length === 0) return;

    if (!window.confirm("Clear all notifications?")) return;

    setItems([]);
    setUnread(0);

    try {
      const res = await fetch("/api/notifications?all=1", { method: "DELETE" });

      if (!res.ok) loadList();
    } catch {
      loadList();
    }
  }

  return (
    <div ref={boxRef} className="relative ml-auto">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `${unread} unread notifications` : "Notifications"}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-gray-700 bg-gray-100 transition-colors hover:bg-gray-200 hover:text-black"
      >
        <Bell size={20} />

        {unread > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-[18px] text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold text-black">Notifications</p>

            <div className="flex items-center gap-3">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAll}
                  className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-black"
                >
                  <CheckCheck size={14} /> Mark all read
                </button>
              )}

              {items.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-red-600"
                >
                  <Trash2 size={14} /> Clear all
                </button>
              )}
            </div>
          </div>

          <div className="max-h-[26rem] overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-gray-400">Loading...</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-gray-400">Nothing yet.</p>
            ) : (
              items.map((item) => (
                <div
                  key={item._id}
                  className={`group relative border-b border-gray-50 transition-colors hover:bg-gray-50 ${
                    item.unread ? "bg-blue-50/40" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex w-full items-start gap-3 px-4 py-3 pr-11 text-left"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.unread ? "bg-blue-600" : "bg-transparent"
                      }`}
                    />

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-black">{item.title}</span>

                      {item.body && (
                        <span className="mt-0.5 block text-xs leading-5 text-gray-500">{item.body}</span>
                      )}

                      <span className="mt-1 block text-[11px] text-gray-400">{timeAgo(item.createdAt)}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => remove(item)}
                    aria-label="Delete notification"
                    title="Delete"
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-200 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
