"use client";

import { useState, useEffect } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Award,
  Briefcase,
  ImageIcon,
  Clock,
  Save,
  X,
  Building2,
  Globe,
  ShieldAlert,
  Wallet,
  IndianRupee,
} from "lucide-react";
import { FEATURES } from "@/lib/features";

const categories = [
  { label: "Select a category", value: "" },
  { label: "Muscle Building", value: "muscle-building" },
  { label: "Weight Loss", value: "weight-loss" },
  { label: "Yoga & Mobility", value: "yoga-mobility" },
  { label: "Fitness & Cardio", value: "fitness-cardio" },
];

const CONSENT_TEXT =
  "I consent to KP WELLORA collecting and verifying my Aadhaar offline e-KYC data, live selfie, certificates, police clearance, emergency contact, and payout details for trainer onboarding and platform safety.";

export default function ProfileEditForm({ initialData, onCancel, onSaved }) {
  const [form, setForm] = useState({
    ...initialData,
    dobInput: "",
    specialtiesInput: initialData.specialties?.join(", ") || "",
    languagesInput: initialData.languages?.join(", ") || "",
    areasServedInput: initialData.areasServed?.join(", ") || "",
    ecName: initialData.emergencyContact?.name || "",
    ecPhone: initialData.emergencyContact?.phone || "",
    ecRelation: initialData.emergencyContact?.relation || "",
    payoutMethod: initialData.payoutDetails?.method || "upi",
    upiId: initialData.payoutDetails?.upiId || "",
    bankName: initialData.payoutDetails?.bankName || "",
    accountHolder: initialData.payoutDetails?.accountHolder || "",
    accountNumber: initialData.payoutDetails?.accountNumber || "",
    ifsc: initialData.payoutDetails?.ifsc || "",
    consentAccepted: Boolean(initialData.consentAt),
  });
  const [gyms, setGyms] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!FEATURES.gyms) return;
    fetch("/api/gyms/public")
      .then((res) => res.json())
      .then((data) => setGyms(data.gyms || []))
      .catch(() => setGyms([]));
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    const splitList = (raw) =>
      String(raw || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const specialties = splitList(form.specialtiesInput);
    const languages = splitList(form.languagesInput);
    const areasServed = splitList(form.areasServedInput);

    const payload = {
      photo: form.photo,
      phone: form.phone,
      gender: form.gender,
      dob: form.dobInput || undefined,
      specialization: form.specialization,
      category: form.category,
      price: form.price !== undefined && form.price !== "" ? Number(form.price) : undefined,
      experience: form.experience,
      certification: form.certification,
      location: form.location,
      bio: form.bio,
      specialties,
      languages,
      areasServed,
      availability: form.availability,
      emergencyContact: {
        name: form.ecName,
        phone: form.ecPhone,
        relation: form.ecRelation,
      },
      payoutDetails: {
        method: form.payoutMethod,
        upiId: form.upiId,
        bankName: form.bankName,
        accountHolder: form.accountHolder,
        accountNumber: form.accountNumber,
        ifsc: form.ifsc,
      },
      consentAccepted: form.consentAccepted,
      gymId: form.gymId,
    };

    try {
      const res = await fetch("/api/trainer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok) {
        setError(result.error || "Failed to save profile.");
        return;
      }

      onSaved({
        ...form,
        ...(result.profile || {}),
        specialties,
        languages,
        areasServed,
        emergencyContact: payload.emergencyContact,
        payoutDetails: payload.payoutDetails,
      });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 space-y-6"
    >
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <Field label="Full Name" name="name" icon={User} value={form.name} onChange={handleChange} disabled />
        <Field label="Email" name="email" icon={Mail} value={form.email} onChange={handleChange} disabled />
        <Field label="Photo URL" name="photo" icon={ImageIcon} value={form.photo} onChange={handleChange} placeholder="https://..." />
        <Field label="Phone *" name="phone" icon={Phone} value={form.phone} onChange={handleChange} />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Gender *</label>
          <select
            name="gender"
            value={form.gender || ""}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-white"
          >
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Date of Birth * {form.hasDob && <span className="text-xs text-emerald-600">(on file)</span>}
          </label>
          <input
            type="date"
            name="dobInput"
            value={form.dobInput}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-white"
          />
          {form.hasDob && (
            <p className="mt-1 text-xs text-gray-500">Leave blank to keep your saved DOB.</p>
          )}
        </div>

        <Field label="City / Location *" name="location" icon={MapPin} value={form.location} onChange={handleChange} />
        <Field label="Specialization *" name="specialization" icon={Award} value={form.specialization} onChange={handleChange} />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Category *</label>
          <select
            name="category"
            value={form.category || ""}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-white"
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Monthly Coaching Fee (₹) *
          </label>
          <div className="relative">
            <IndianRupee size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="number"
              name="price"
              min="1"
              step="1"
              value={form.price ?? ""}
              onChange={handleChange}
              placeholder="e.g. 5000"
              className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all"
            />
          </div>
        </div>

        {FEATURES.gyms && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Affiliated Gym (optional)</label>
            <div className="relative">
              <Building2 size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <select
                name="gymId"
                value={form.gymId || ""}
                onChange={handleChange}
                className="w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all bg-white"
              >
                <option value="">Not affiliated with a gym</option>
                {gyms.map((gym) => (
                  <option key={gym._id} value={gym._id}>
                    {gym.name} — {gym.location}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <Field label="Experience *" name="experience" icon={Briefcase} value={form.experience} onChange={handleChange} placeholder="e.g. 5 years" />
        <Field label="Certification" name="certification" icon={Award} value={form.certification} onChange={handleChange} />
        <Field label="Availability" name="availability" icon={Clock} value={form.availability} onChange={handleChange} placeholder="e.g. Mon–Sat, 6 AM – 8 PM" />
        <Field label="Languages Spoken *" name="languagesInput" icon={Globe} value={form.languagesInput} onChange={handleChange} placeholder="English, Hindi, Kannada" />
        <Field label="Areas / Pincodes Served *" name="areasServedInput" icon={MapPin} value={form.areasServedInput} onChange={handleChange} placeholder="Indiranagar, Koramangala, 560038" />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          Specialties (comma-separated)
        </label>
        <input
          type="text"
          name="specialtiesInput"
          value={form.specialtiesInput}
          onChange={handleChange}
          placeholder="e.g. Strength Training, Injury Prevention, Nutrition Coaching"
          className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Bio *</label>
        <textarea
          name="bio"
          rows={4}
          value={form.bio}
          onChange={handleChange}
          className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all resize-none"
        />
      </div>

      <div className="border-t border-gray-100 pt-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-black">
          <ShieldAlert size={16} /> Emergency Contact *
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Contact Name" name="ecName" icon={User} value={form.ecName} onChange={handleChange} />
          <Field label="Contact Phone" name="ecPhone" icon={Phone} value={form.ecPhone} onChange={handleChange} />
          <Field label="Relation" name="ecRelation" icon={User} value={form.ecRelation} onChange={handleChange} placeholder="e.g. Spouse, Parent" />
        </div>
      </div>

      <div className="border-t border-gray-100 pt-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-black">
            <Wallet size={16} /> Payout Details (UPI or Bank Account) *
          </div>
          <select
            name="payoutMethod"
            value={form.payoutMethod}
            onChange={handleChange}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium bg-white"
          >
            <option value="upi">UPI ID</option>
            <option value="bank">Bank Transfer</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="UPI ID" name="upiId" icon={Wallet} value={form.upiId} onChange={handleChange} placeholder="name@okhdfc" />
          <Field label="Account Holder Name" name="accountHolder" icon={User} value={form.accountHolder} onChange={handleChange} />
          <Field label="Bank Name" name="bankName" icon={Building2} value={form.bankName} onChange={handleChange} />
          <Field label="Account Number" name="accountNumber" icon={Wallet} value={form.accountNumber} onChange={handleChange} />
          <Field label="IFSC Code" name="ifsc" icon={Wallet} value={form.ifsc} onChange={handleChange} />
        </div>
      </div>

      <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-xs text-gray-700 cursor-pointer">
        <input
          type="checkbox"
          checked={form.consentAccepted}
          onChange={(e) => setForm((prev) => ({ ...prev, consentAccepted: e.target.checked }))}
          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
        />
        <span>{CONSENT_TEXT}</span>
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 rounded-lg bg-black text-white font-medium hover:bg-gray-800 transition-colors disabled:opacity-60"
        >
          <Save size={18} />
          {saving ? "Saving..." : "Save Changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 rounded-lg border border-gray-200 text-gray-700 font-medium hover:border-gray-300 transition-colors"
        >
          <X size={18} />
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({ label, name, icon: Icon, value, onChange, disabled = false, placeholder = "" }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <div className="relative">
        <Icon size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          name={name}
          value={value || ""}
          onChange={onChange}
          disabled={disabled}
          placeholder={placeholder}
          className={`w-full pl-11 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-black transition-all ${
            disabled ? "bg-gray-50 text-gray-500 cursor-not-allowed" : ""
          }`}
        />
      </div>
    </div>
  );
}
