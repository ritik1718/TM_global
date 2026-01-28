import React from 'react'

function Footer() {
  return (
<footer className="flex justify-center bg-gray-50">
  <div className="flex w-full max-w-[960px] flex-col">
    <div className="flex flex-col gap-6 px-5 py-10 text-center">
      {/* Links Section */}
      <div className="flex flex-wrap items-center justify-center gap-4 md:gap-6">
        <a 
          className="text-[#A18249] text-sm sm:text-base font-normal leading-normal min-w-32 md:min-w-40" 
          href="#"
        >
          Privacy Policy
        </a>
        <a 
          className="text-[#A18249] text-sm sm:text-base font-normal leading-normal min-w-32 md:min-w-40" 
          href="#"
        >
          Terms of Service
        </a>
      </div>
      {/* Copyright Section */}
      <p className="text-[#A18249] text-sm sm:text-base font-normal leading-normal">
        © 2023 HealthCareHub. All rights reserved.
      </p>
    </div>
  </div>
</footer>
  )
}

export default Footer