"use client";

import dynamic from "next/dynamic";

const ControlRoomLoader = dynamic(() => import("@/components/three/ControlRoom"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center">
      <div className="text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-violet/30 border-t-violet" />
        <p className="mt-3 text-xs uppercase tracking-[0.18em] text-white/35">Loading 3D control room</p>
      </div>
    </div>
  ),
});

export default ControlRoomLoader;
