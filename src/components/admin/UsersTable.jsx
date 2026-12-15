"use client";

import { useState, useMemo } from "react";
import { Eye, EyeOff, KeyRound, Search, UserPlus, X } from "lucide-react";

const roleStyles = {
  user: "bg-gray-100 text-gray-700",
  trainer: "bg-[#86bb27]/10 text-[#86bb27]",
  "gym-owner": "bg-[#86bb27]/10 text-[#86bb27]",
  sales: "bg-green-50 text-green-700",
  admin: "bg-black text-white",
};

export default function UsersTable({ users, currentAdminId }) {
  const [items, setItems] = useState(users);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loadingId, setLoadingId] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createdBanner, setCreatedBanner] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [newAccount, setNewAccount] = useState({
    name: "",
    email: "",
    password: "",
    role: "sales",
  });

  function generatePassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$";
    let pw = "";
    for (let i = 0; i < 12; i++) {
      pw += chars[Math.floor(Math.random() * chars.length)];
    }
    setNewAccount((prev) => ({ ...prev, password: pw }));
    setShowPassword(true);
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    if (creating) return;
    setCreateError("");
    setCreatedBanner("");
    setCreating(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAccount),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Could not create account.");
        return;
      }

      setItems((current) => [data.user, ...current]);
      setCreatedBanner(
        `Account created for ${data.user.name} (${data.user.email}) with role "${data.user.role}". They can now log in at /login.`
      );
      setNewAccount({ name: "", email: "", password: "", role: "sales" });
      setShowCreateForm(false);
    } catch {
      setCreateError("Network error while creating account.");
    } finally {
      setCreating(false);
    }
  }

  const filtered = useMemo(() => {
    return items.filter((u) => {
      const matchesQuery =
        u.name?.toLowerCase().includes(query.toLowerCase()) ||
        u.email?.toLowerCase().includes(query.toLowerCase());

      const matchesRole = roleFilter ? u.role === roleFilter : true;

      return matchesQuery && matchesRole;
    });
  }, [items, query, roleFilter]);

  const handleRoleChange = async (id, newRole) => {
    setLoadingId(id);

    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error);
      }

      setItems((current) =>
        current.map((u) => (u._id === id ? { ...u, role: newRole } : u))
      );
    } catch (err) {
      alert(err.message || "Something went wrong.");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div>
      {createdBanner && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{createdBanner}</span>
          <button
            type="button"
            onClick={() => setCreatedBanner("")}
            className="text-emerald-700 hover:text-emerald-950"
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateUser}
          className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-black">
                Create Team Login
              </h2>
              <p className="text-xs text-gray-500">
                Create a login ID and password directly without self-registration.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-black"
              aria-label="Close form"
            >
              <X size={18} />
            </button>
          </div>

          {createError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {createError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={newAccount.name}
                onChange={(e) =>
                  setNewAccount((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g. Priya Sharma"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Login Email *
              </label>
              <input
                type="email"
                required
                value={newAccount.email}
                onChange={(e) =>
                  setNewAccount((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="sales@kpwellora.com"
                className="w-full px-3.5 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Password (min 8 chars) *
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={newAccount.password}
                    onChange={(e) =>
                      setNewAccount((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    placeholder="Enter password"
                    className="w-full pl-3.5 pr-9 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={generatePassword}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  <KeyRound size={14} />
                  Generate
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Role
              </label>
              <select
                value={newAccount.role}
                onChange={(e) =>
                  setNewAccount((prev) => ({ ...prev, role: e.target.value }))
                }
                className="w-full px-3.5 py-2 rounded-lg border border-gray-200 text-sm bg-white focus:outline-none focus:border-black"
              >
                <option value="sales">Sales</option>
                <option value="trainer">Trainer</option>
                <option value="admin">Admin</option>
                <option value="gym-owner">Gym Owner</option>
                <option value="user">User</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-lg bg-black text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
            >
              {creating ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      )}

      {/* Search and filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500"
          />

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all text-sm"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all text-sm bg-white"
        >
          <option value="">All Roles</option>
          <option value="user">Users</option>
          <option value="trainer">Trainers</option>
          <option value="sales">Sales</option>
          <option value="gym-owner">Gym Owners</option>
          <option value="admin">Admins</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setCreateError("");
            setShowCreateForm((v) => !v);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-black text-white text-sm font-medium hover:bg-gray-800 transition-colors whitespace-nowrap"
        >
          <UserPlus size={16} />
          Create Account
        </button>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {/* Desktop-only table headings */}
        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-medium text-gray-500 uppercase tracking-wide">
          <div className="col-span-4">User</div>
          <div className="col-span-3">Joined</div>
          <div className="col-span-2">Role</div>
          <div className="col-span-3 text-right">Change Role</div>
        </div>

        <div className="divide-y divide-gray-100">
          {filtered.map((user) => {
            const isSelf = user._id === currentAdminId;

            const joinedDate = user.createdAt
              ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "—";

            return (
              <div
                key={user._id}
                className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-4 px-4 sm:px-6 py-4 hover:bg-gray-50 transition-colors items-center"
              >
                {/* User profile */}
                <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center text-sm font-semibold shrink-0">
                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>

                  <div className="min-w-0">
                    <p className="font-medium text-black text-sm truncate">
                      {user.name || "Unnamed User"}{" "}
                      {isSelf && (
                        <span className="text-gray-400 font-normal">(you)</span>
                      )}
                    </p>

                    <p className="text-xs text-gray-500 truncate">
                      {user.email || "No email"}
                    </p>
                  </div>
                </div>

                {/* Mobile details */}
                <div className="grid grid-cols-2 gap-3 md:contents">
                  <div className="md:col-span-3">
                    <p className="text-[11px] uppercase tracking-wide text-gray-400 md:hidden mb-1">
                      Joined
                    </p>
                    <p className="text-sm text-gray-500">{joinedDate}</p>
                  </div>

                  <div className="md:col-span-2">
                    <p className="text-[11px] uppercase tracking-wide text-gray-400 md:hidden mb-1">
                      Current Role
                    </p>
                    <span
                      className={`inline-flex text-xs font-medium px-2.5 py-1 rounded-full capitalize ${roleStyles[user.role] || roleStyles.user}`}
                    >
                      {user.role}
                    </span>
                  </div>
                </div>

                {/* Role selector */}
                <div className="md:col-span-3 flex flex-col gap-1 md:items-end">
                  <label className="text-[11px] uppercase tracking-wide text-gray-400 md:hidden">
                    Change Role
                  </label>

                  <select
                    value={user.role}
                    disabled={isSelf || loadingId === user._id}
                    onChange={(e) =>
                      handleRoleChange(user._id, e.target.value)
                    }
                    className="w-full md:w-auto px-3 py-2 md:py-1.5 rounded-lg border border-gray-200 text-sm md:text-xs font-medium focus:outline-none focus:border-black transition-all bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="user">User</option>
                    <option value="trainer">Trainer</option>
                    <option value="sales">Sales</option>
                    <option value="gym-owner">Gym Owner</option>
                    <option value="admin">Admin</option>
                  </select>

                  {isSelf && (
                    <p className="text-[11px] text-gray-400 md:hidden">
                      You cannot change your own role.
                    </p>
                  )}

                  {loadingId === user._id && (
                    <p className="text-[11px] text-blue-600 md:hidden">
                      Updating role…
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="p-8 sm:p-12 text-center text-gray-500 text-sm">
            No users match your search.
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((user) => {
          const isSelf = user._id === currentAdminId;

          const joinedDate = user.createdAt
            ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "—";

          return (
            <div
              key={user._id}
              className="rounded-2xl border border-gray-200 bg-white p-4 hover:border-black/20 hover:shadow-sm transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center text-sm font-semibold shrink-0">
                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-black text-sm truncate">
                      {user.name || "Unnamed User"}{" "}
                      {isSelf && <span className="text-gray-400 font-normal">(you)</span>}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{user.email || "No email"}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 text-xs font-medium px-2.5 py-1 rounded-full capitalize ${roleStyles[user.role] || roleStyles.user}`}
                >
                  {user.role}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-gray-400">Joined</p>
                  <p className="mt-0.5 font-medium text-gray-500">{joinedDate}</p>
                </div>
                <div>
                  <p className="text-gray-400">Current Role</p>
                  <p className="mt-0.5 font-medium text-gray-500">{user.role}</p>
                </div>
              </div>

              <div className="mt-3">
                <label className="text-[11px] uppercase tracking-wide text-gray-400 block mb-1">Change Role</label>
                <select
                  value={user.role}
                  disabled={isSelf || loadingId === user._id}
                  onChange={(e) => handleRoleChange(user._id, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm font-medium focus:outline-none focus:border-black bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="user">User</option>
                  <option value="trainer">Trainer</option>
                  <option value="sales">Sales</option>
                  <option value="gym-owner">Gym Owner</option>
                  <option value="admin">Admin</option>
                </select>
                {isSelf && <p className="mt-1 text-[11px] text-gray-400">You cannot change your own role.</p>}
                {loadingId === user._id && <p className="mt-1 text-[11px] text-blue-600">Updating role…</p>}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-gray-500 text-sm">
            No users match your search.
          </div>
        )}
      </div>
    </div>
  );
}