import { useEffect, useState } from "react";
import api from "../api/api";
import { useNavigate } from "react-router-dom";

function UserCard({ user, type, onApprove, actionLoading }) {
  const isDoctor = type === "doctor";

  return (
    <div className="p-4 rounded-2xl border border-slate-700 bg-slate-900/30 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div>
        <div className="text-white font-bold">{user.name}</div>
        <div className="text-slate-400 text-sm">
          {user.email} · {user.phone || "—"}
        </div>
        <div className="text-slate-500 text-xs mt-1">
          Created: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "—"}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {isDoctor ? (
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              user.isApproved
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
            }`}
          >
            {user.isApproved ? "Approved" : "Pending"}
          </span>
        ) : (
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              user.profileCompleted
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                : "bg-slate-500/20 text-slate-300 border border-slate-500/30"
            }`}
          >
            {user.profileCompleted ? "Profile Complete" : "Profile Incomplete"}
          </span>
        )}

        {isDoctor && user.isApproved !== true ? (
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => onApprove(user._id)}
            className="px-4 py-2 bg-brand-accent text-brand-primary font-black rounded-xl hover:opacity-90 transition-colors cursor-pointer disabled:opacity-60"
          >
            {actionLoading ? "Approving..." : "Approve"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Section({ title, subtitle, users, type, loading, emptyText, onApprove, actionLoading }) {
  return (
    <div className="glass-dark p-6 rounded-3xl border border-slate-800">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <p className="text-slate-400 text-sm mt-1">{subtitle}</p>
        </div>
        <div className="text-slate-400 text-xs font-mono">
          Count: <span className="text-slate-200">{users.length}</span>
        </div>
      </div>

      {loading ? (
        <div className="text-slate-300">Loading...</div>
      ) : users.length === 0 ? (
        <div className="text-slate-400 text-sm">{emptyText}</div>
      ) : (
        <div className="space-y-3">
          {users.map((user) => (
            <UserCard
              key={user._id}
              user={user}
              type={type}
              onApprove={onApprove}
              actionLoading={actionLoading}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();

  const [pendingDoctors, setPendingDoctors] = useState([]);
  const [allDoctors, setAllDoctors] = useState([]);
  const [allPatients, setAllPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const loadAdminData = async () => {
    setLoading(true);
    setError("");
    try {
      const [pendingRes, overviewRes] = await Promise.all([
        api.get("/admin/doctors/pending"),
        api.get("/admin/users/overview")
      ]);

      setPendingDoctors(pendingRes.data?.data || []);
      setAllDoctors(overviewRes.data?.data?.doctors || []);
      setAllPatients(overviewRes.data?.data?.patients || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load admin dashboard data");
      setPendingDoctors([]);
      setAllDoctors([]);
      setAllPatients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApprove = async (id) => {
    setActionLoading(true);
    setError("");
    try {
      await api.put(`/admin/doctors/${id}/approve`);
      await loadAdminData();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to approve doctor");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-brand-primary text-slate-50 p-6 md:p-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-black text-white">Admin Panel</h1>
            <p className="text-slate-300 text-sm mt-2">
              Approve doctors before they can access the doctor dashboard.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2 bg-brand-danger text-white rounded-lg font-medium hover:bg-rose-600 transition-colors cursor-pointer shadow-lg shadow-brand-danger/20"
          >
            Logout
          </button>
        </div>

        {error ? (
          <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm mb-4">
            {error}
          </div>
        ) : null}

        <div className="glass-dark p-6 rounded-3xl border border-slate-800">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-xl font-bold text-white">Pending Doctors</h2>
            <div className="text-slate-400 text-xs font-mono">
              Seeded admin: <span className="text-slate-200">admin@test.com / Admin@123</span>
            </div>
          </div>

          {loading ? (
            <div className="text-slate-300">Loading...</div>
          ) : pendingDoctors.length === 0 ? (
            <div className="text-slate-400 text-sm">No pending doctors right now.</div>
          ) : (
            <div className="space-y-3">
              {pendingDoctors.map((d) => (
                <div
                  key={d._id}
                  className="p-4 rounded-2xl border border-slate-700 bg-slate-900/30 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                >
                  <div>
                    <div className="text-white font-bold">{d.name}</div>
                    <div className="text-slate-400 text-sm">
                      {d.email} · {d.phone || "—"}
                    </div>
                    <div className="text-slate-500 text-xs mt-1">
                      Created: {d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "—"}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleApprove(d._id)}
                    className="px-4 py-2 bg-brand-accent text-brand-primary font-black rounded-xl hover:opacity-90 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {actionLoading ? "Approving..." : "Approve"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
