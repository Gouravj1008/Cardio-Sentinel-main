import { motion } from "framer-motion";
import BrandLogo, { BrandMark } from "./BrandLogo";

export default function Loader() {
    return (
        <div className="fixed inset-0 z-[9999] bg-brand-primary flex flex-col items-center justify-center overflow-hidden">
            <div className="absolute inset-0 neural-grid opacity-10" />

            <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="relative z-10 flex flex-col items-center"
            >
                {/* AI Brain/Heart mixed pulse SVG */}
                <div className="w-24 h-24 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-brand-accent/20 rounded-full animate-ping" style={{ animationDuration: '2s' }} />
                    <div className="absolute inset-2 bg-brand-accent/40 rounded-full animate-pulse z-0" />
                    <BrandMark className="relative z-10 !w-16 animate-pulse-slow" />
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="mt-8 text-center"
                >
                    <BrandLogo tone="dark" compact className="mb-3" />
                    <div className="flex gap-1 justify-center items-center">
                        <span className="text-xs text-brand-accent uppercase tracking-widest font-bold">Initializing Neural Core</span>
                        <motion.span
                            animate={{ opacity: [0, 1, 0] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            className="text-brand-accent font-black"
                        >...</motion.span>
                    </div>
                </motion.div>

                <div className="mt-8 w-64 h-1 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 2.5, ease: "easeInOut" }}
                        className="h-full bg-brand-accent"
                    />
                </div>
            </motion.div>
        </div>
    );
}
