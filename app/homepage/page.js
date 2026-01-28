import React from "react";

const HealthCareHub = () => {
  return (
    <div className="relative flex min-h-screen flex-col bg-white overflow-x-hidden">
      {/* Main Content */}
      <div className="px-40 flex flex-1 justify-center py-5">
        <div className="max-w-[960px] w-full">
          <div className="relative">
            <div
              className="min-h-[480px] flex flex-col justify-end bg-cover bg-center p-4 gap-6 rounded-xl"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(0, 0, 0, 0.1), rgba(0, 0, 0, 0.4)), url("https://cdn.usegalileo.ai/sdxl10/0336cf4d-c492-41f6-ba40-5bf20a8ff215.png")',
              }}
            >
              <h1 className="text-white text-4xl font-black tracking-tight">Welcome to HealthCareHub</h1>
              <h2 className="text-white text-sm">Your trusted partner in healthcare, offering top-notch medical services and facilities.</h2>
              <button className="h-10 px-5 bg-[#019863] text-white text-sm font-bold rounded-full">
                Learn More
              </button>
            </div>
          </div>

          <h2 className="text-2xl font-bold mt-5 px-4">Our Services</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-4 py-5">
            {[
              {
                title: "Surgery",
                description: "Our state-of-the-art surgical facilities ensure the highest standards of care.",
                imageUrl: "https://cdn.usegalileo.ai/sdxl10/844fd594-f07d-47c1-b818-6c813ba43c9d.png",
              },
              {
                title: "Inpatient Care",
                description: "Comprehensive inpatient services with dedicated nursing staff.",
                imageUrl: "https://cdn.usegalileo.ai/sdxl10/563905a5-d725-4bfb-a0ea-0b434ad6510b.png",
              },
              {
                title: "Outpatient Services",
                description: "Convenient outpatient services for routine check-ups and minor procedures.",
                imageUrl: "https://cdn.usegalileo.ai/sdxl10/a34185ad-8650-4171-8f75-18f69ed9057f.png",
              },
            ].map((service, index) => (
              <div key={index} className="flex flex-col gap-3">
                <div
                  className="aspect-video bg-center bg-cover rounded-xl"
                  style={{ backgroundImage: `url("${service.imageUrl}")` }}
                ></div>
                <div>
                  <p className="text-base font-medium">{service.title}</p>
                  <p className="text-sm text-[#A18249]">{service.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 px-4 py-3">
            <div className="flex flex-col p-3 border border-[#E9DFCE] rounded-lg">
              <p className="text-2xl font-bold">123 Heath St, Wellness City, HC 45578</p>
              <p className="text-sm text-[#A18249]">Contact Us</p>
            </div>
            <div className="flex flex-col p-3 border border-[#E9DFCE] rounded-lg">
              <p className="text-2xl font-bold">(123) 456-7890</p>
              <p className="text-sm text-[#A18249]">Phone</p>
            </div>
          </div>

          <p className="text-sm text-[#A18249] underline px-4">Email: info@healthcarehub.com</p>
        </div>
      </div>

      {/* Footer */}
      <footer className="flex justify-center py-10">
        <div className="max-w-[960px] w-full text-center">
          <div className="flex justify-around gap-6">
            <a className="text-[#A18249] text-base" href="#">
              Privacy Policy
            </a>
            <a className="text-[#A18249] text-base" href="#">
              Terms of Use
            </a>
            <a className="text-[#A18249] text-base" href="#">
              Contact Us
            </a>
          </div>
          <div className="flex justify-center gap-4 py-6">
            {/* Social Media Icons */}
            <a href="#" className="text-[#A18249]">
              {/* Facebook Icon */}
              <svg width="24" height="24" fill="currentColor" viewBox="0 0 256 256">
                <path d="M128 24A104 104 0 1 0 232 128 104.11 104.11 0 0 0 128 24Zm8 191.63V152h24a8 8 0 0 0 0-16H136V112a16 16 0 0 1 16-16h16a8 8 0 0 0 0-16H152a32 32 0 0 0-32 32v24H96a8 8 0 0 0 0 16h24v63.63a88 88 0 1 1 16 0Z" />
              </svg>
            </a>
            <a href="#" className="text-[#A18249]">
              {/* Twitter Icon */}
              <svg width="24" height="24" fill="currentColor" viewBox="0 0 256 256">
                <path d="M247.39 68.94A8 8 0 0 0 240 64H209.57A48.66 48.66 0 0 0 168.1 40a46.91 46.91 0 0 0-33.75 13.7A47.9 47.9 0 0 0 120 88v6.09C77.33 90.66 46.05 67.31 32.44 44.6A8 8 0 0 0 18.56 46a95.13 95.13 0 0 0-9.46 40c0 53 43 96 96 96a95.26 95.26 0 0 0 55.84-18.06 8 8 0 0 0 12.67-7.19l-1.08-9.42A48.66 48.66 0 0 0 216 104h24a8 8 0 0 0 7.39-11.37Z" />
              </svg>
            </a>
            <a href="#" className="text-[#A18249]">
              {/* Instagram Icon */}
              <svg width="24" height="24" fill="currentColor" viewBox="0 0 256 256">
                <path d="M128 80a48 48 0 1 0 48 48 48.05 48.05 0 0 0-48-48Zm0 80a32 32 0 1 1 32-32 32.05 32.05 0 0 1-32 32ZM176 40H80a40.05 40.05 0 0 0-40 40v96a40.05 40.05 0 0 0 40 40h96a40.05 40.05 0 0 0 40-40V80a40.05 40.05 0 0 0-40-40Zm24 136a24.07 24.07 0 0 1-24 24H80a24.07 24.07 0 0 1-24-24V80a24.07 24.07 0 0 1 24-24h96a24.07 24.07 0 0 1 24 24Zm-16-112a16 16 0 1 1-16-16 16 16 0 0 1 16 16Z" />
              </svg>
            </a>
          </div>
          <p className="text-[#A18249] text-sm">© 2024 HealthCareHub. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default HealthCareHub;
