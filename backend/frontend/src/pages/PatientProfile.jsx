import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import PatientPortal from "./PatientPortal";

export default function PatientProfile() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    bloodGroup: "",
    dateOfBirth: "",
    gender: "",
    address: { street: "", city: "", state: "", pincode: "" }
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        setError("");
        const res = await api.get("/patient/profile");
        const user = res.data?.data || {};
        if (!mounted) return;

        setForm({
          name: user.name || "",
          email: user.email || "",
          phone: user.phone || "",
          bloodGroup: user.bloodGroup || "",
          dateOfBirth: user.dateOfBirth ? String(user.dateOfBirth).slice(0, 10) : "",
          gender: user.gender || "",
          address: {
            street: user.address?.street || "",
            city: user.address?.city || "",
            state: user.address?.state || "",
            pincode: user.address?.pincode || ""
          }
        });
      } catch (err) {
        if (mounted) setError(err?.response?.data?.message || err?.message || "Failed to load profile");
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await api.put("/patient/profile", {
        name: form.name,
        phone: form.phone,
        bloodGroup: form.bloodGroup,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender || null,
        address: form.address
      });

      const completed = res.data?.data?.profileCompleted;
      if (completed) navigate("/patient-portal/devices");
      else setError("Profile updated. Complete all required fields to unlock devices/reports.");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <PatientPortal>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-black text-white">Patient Profile</h3>
          <button
            type="button"
            onClick={() => navigate("/patient-portal")}
            className="px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-700 text-white hover:bg-slate-900/60 transition-colors"
          >
            Back to Portal
          </button>
        </div>

        {error ? <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm">{error}</div> : null}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Full Name</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Contact (Phone)</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              required
              disabled={saving}
            />
          </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Email</label>
                <input
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
                  value={form.email}
                  disabled
                  readOnly
                />
              </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Blood Group</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.bloodGroup}
              onChange={(e) => setForm((prev) => ({ ...prev, bloodGroup: e.target.value }))}
              required
              disabled={saving}
              placeholder="e.g., A+"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Gender</label>
            <select
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.gender}
              onChange={(e) => setForm((prev) => ({ ...prev, gender: e.target.value }))}
              disabled={saving}
            >
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Date of Birth</label>
            <input
              type="date"
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.dateOfBirth}
              onChange={(e) => setForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))}
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Street Address</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.address.street}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, address: { ...prev.address, street: e.target.value } }))
              }
              required
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">City</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.address.city}
              onChange={(e) => setForm((prev) => ({ ...prev, address: { ...prev.address, city: e.target.value } }))}
              required
              disabled={saving}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">State</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.address.state}
              onChange={(e) => setForm((prev) => ({ ...prev, address: { ...prev.address, state: e.target.value } }))}
              required
              disabled={saving}
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Pincode</label>
            <input
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              value={form.address.pincode}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, address: { ...prev.address, pincode: e.target.value } }))
              }
              required
              disabled={saving}
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-between gap-3 mt-2">
            <button
              type="submit"
              disabled={loading || saving}
              className="flex-1 py-4 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] hover:-translate-y-1 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </PatientPortal>
  );
}

