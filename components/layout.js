
// src/components/TimemattersBackground.jsx
import React from 'react';
import { Clock, Heart } from 'lucide-react';

const TimemattersBackground = () => {
  return (
    <div className="fixed inset-0 w-screen h-screen flex items-center justify-center pointer-events-none z-0 ">
      <div className="opacity-100 flex flex-col items-center">
        {/* Logo Icon */}
        <div className="relative flex items-center justify-center mb-4">
          <Clock className="w-48 h-48 text-[#019863]" strokeWidth={1} />
          <Heart className="absolute w-24 h-24 text-[#E9DFCE]" strokeWidth={1} />
        </div>
        
        {/* Logo Text */}
        <div className="text-center">
          <h1 className="text-6xl font-bold tracking-tight">
            <span className="text-[#019863]">Time</span>
            <span className="text-gray-700">-</span>
            <span className="text-[#E9DFCE]">Matters</span>
          </h1>
          <p className="text-xl text-gray-500 mt-2">Medical Center</p>
        </div>
      </div>
    </div>
  );
};

export default TimemattersBackground;