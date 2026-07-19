import { useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "./BrandLogo";

export default function Navbar() {
    const navigate = useNavigate();
    const location = useLocation();

    const patientIdMatch = location.pathname.match(/^\/patient\/([^/]+)\//);
    const patientId = patientIdMatch?.[1] || null;

    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    return (
        <nav className="sticky top-0 z-50 glass px-6 py-4 flex justify-between items-center">
            <button
                type="button"
                className="cursor-pointer"
                onClick={() => navigate("/dashboard")}
            >
                <BrandLogo tone="dark" compact />
            </button>
            <div className="flex items-center gap-3">
                {patientId && (
                    <>
                        <button
                            onClick={() => navigate(`/patient/${patientId}/live`)}
                            className="px-4 py-2 bg-brand-danger text-white rounded-lg font-medium hover:opacity-90 transition-colors cursor-pointer flex items-center gap-1.5 shadow-lg shadow-brand-danger/20"
                        >
                            <span className="w-2 h-2 rounded-full bg-white animate-pulse inline-block" />
                            Live Analysis
                        </button>
                        <button
                            onClick={() => navigate(`/patient/${patientId}/ai`)}
                            className="px-4 py-2 bg-brand-accent text-slate-900 rounded-lg font-medium hover:opacity-90 transition-colors cursor-pointer"
                        >
                            AI Console
                        </button>
                    </>
                )}
                <button
                    onClick={handleLogout}
                    className="px-5 py-2 bg-brand-danger text-white rounded-lg font-medium hover:bg-rose-600 transition-colors cursor-pointer shadow-lg shadow-brand-danger/20"
                >
                    Logout
                </button>
            </div>
        </nav>
    );
}
