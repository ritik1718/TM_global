'use client'
import React from "react";

const HospitalDashboard = () => {
  return (
    <div className="relative flex size-full min-h-screen flex-col bg-white overflow-x-hidden" style={{ fontFamily: 'Inter, "Noto Sans", sans-serif' }}>
      <div className="layout-container flex h-full grow flex-row">
        <aside className="w-64 bg-white p-6 border-r border-gray-200 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <img src="https://cdn.usegalileo.ai/sdxl10/e0948fed-cbe8-4335-bc02-1077cae2f976.png" alt="Dr. Jane Doe" className="rounded-full h-12 w-12" />
            <div>
              <h1 className="text-lg font-semibold">Dr. Jane Doe</h1>
              <p className="text-sm text-gray-500">MD | Clinic</p>
            </div>
          </div>
          <button className="w-full flex items-center gap-2 p-3 bg-gray-100 rounded-lg text-left font-medium">
            <span className="text-xl">➕</span> New Patient
          </button>
          <nav className="flex flex-col gap-4 text-gray-700">
            {['Patient List', 'Calendar', 'Tasks', 'Reports', 'Training'].map((item, index) => (
              <a key={index} href="#" className="flex items-center gap-2 text-lg">
                <span className="text-xl">📋</span> {item}
              </a>
            ))}
          </nav>
          <button className="mt-auto bg-blue-600 text-white py-3 rounded-lg font-medium">Invite a friend</button>
        </aside>
        <main className="flex-1 p-10">
          <h2 className="text-3xl font-bold">Calendar</h2>
          <div className="flex items-center justify-between mt-6">
            <div className="flex gap-2 bg-gray-100 rounded-lg p-1">
              {['Day', 'Week', 'Month'].map((view) => (
                <button key={view} className="px-4 py-2 rounded-lg text-gray-600 font-medium hover:bg-white">{view}</button>
              ))}
            </div>
            <button className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg">New Event</button>
          </div>
          <div className="mt-8 bg-gray-100 p-6 rounded-lg w-fit">
            <div className="flex justify-between text-lg font-semibold mb-4">
              <span className="cursor-pointer">⬅</span>
              <span>October 2022</span>
              <span className="cursor-pointer">➡</span>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-gray-600">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(day => (<span key={day} className="font-medium">{day}</span>))}
              {[...Array(30)].map((_, index) => (
                <span key={index} className={`p-2 rounded-full ${index === 4 || index === 29 ? 'bg-blue-600 text-white' : ''}`}>{index + 1}</span>
              ))}
            </div>
          </div>
          <div className="mt-10">
            <h3 className="text-xl font-bold mb-4">Appointments</h3>
            <div className="flex flex-col gap-4">
              {[{ name: 'John Smith', date: 'Oct 10, 2022 8:00-9:00 AM' }, { name: 'Jane Doe', date: 'Oct 10, 2022 8:00-9:00 AM' }].map((appt, index) => (
                <div key={index} className="flex items-center gap-4">
                  <img src="https://cdn.usegalileo.ai/sdxl10/e0948fed-cbe8-4335-bc02-1077cae2f976.png" className="h-12 w-12 rounded-full" />
                  <div>
                    <h4 className="text-lg font-medium">{appt.name}</h4>
                    <p className="text-sm text-gray-500">{appt.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default HospitalDashboard;
