import React, { useEffect, useState } from 'react';
import { ArrowRight, Cpu } from 'lucide-react';
import Nexgile3DScene from './Nexgile3DScene';

export default function IntroSplash3D({ open, onClose }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFading(false);
    const fadeTimer = setTimeout(() => setFading(true), 3700);
    const closeTimer = setTimeout(() => onClose(), 4300);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(closeTimer);
    };
  }, [open, onClose]);

  if (!open) return null;

  const dismiss = () => {
    setFading(true);
    setTimeout(() => onClose(), 320);
  };

  return (
    <div
      className={`fixed inset-0 z-[200] bg-[#060c1b] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <Nexgile3DScene className="w-full h-full" showOverlayTitle={false} />

      {/* Bottom Cinematic Brand Overlay */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-10 pt-24 bg-gradient-to-t from-[#060c1b] via-[#060c1b]/80 to-transparent flex flex-col items-center text-center px-6">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <span className="text-3xl sm:text-4xl font-black tracking-[0.18em] text-white drop-shadow-lg">
            NEXGILE
          </span>
        </div>
        <p className="text-xs sm:text-sm font-semibold tracking-[0.28em] text-sky-300 uppercase">
          FactoryIQ Manufacturing Excellence Portal
        </p>

        <div className="w-64 h-1 rounded-full bg-slate-800 overflow-hidden mt-5">
          <div className="h-full bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300 animate-[loadBar_3.7s_ease-out_forwards]" />
        </div>

        <button
          onClick={dismiss}
          className="pointer-events-auto mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-600/90 hover:bg-blue-500 text-white text-xs font-semibold tracking-wide border border-sky-400/40 shadow-lg shadow-blue-950/50 backdrop-blur-md transition-all cursor-pointer"
        >
          Enter NEXGILE Portal <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
