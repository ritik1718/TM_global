'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Link as LinkIcon, ShieldCheck, Loader2 } from 'lucide-react';
import Sidebar from '@/components/AdminSidebar';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const PatientQrCodes = () => {
  const { data: session, status } = useSession();
  const { hospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();

  const [origin, setOrigin] = useState('');
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const allowedRoles = ['admin', 'doctor', 'technician', 'receptionist', 'pharmacist'];

  // Generate dynamic paths with hospCode embedded
  const getRolePaths = () => [
    {
      role: 'Patient Registration',
      path: `/hospitals/${hospCode}`, // New direct hospital link - auto selects hospital & redirects to Register
      color: '#059669', // Green
      description: 'Scan to Register New Patient',
      footer: 'Hospital Registration Portal'
    },
    {
      role: 'Patient Dashboard',
      path: `/hospitals/patientprofile-redirect/${hospCode}`, // Auto selects hospital & redirects to Dashboard
      color: '#2563EB', // Blue
      description: 'Scan to see Appointments',
      footer: 'Patient Information'
    }
  ];

  const rolePaths = getRolePaths();

  // 1. Handle Authentication and Authorization
  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (session?.user?.role && allowedRoles.includes(session.user.role)) {
      setIsAuthorized(true);
    } else {
      router.push('/'); // Redirect if role is not allowed
    }
  }, [status, session, router]);

  // Hospital selection check
  useEffect(() => {
    if (status === 'loading' || hospCodeLoading) return;
    if (!hospCode && status === 'authenticated' && isAuthorized) {
      router.push('/hospitals');
    }
  }, [hospCode, hospCodeLoading, status, isAuthorized, router]);

  // 2. Detect Domain
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
      setLoading(false);
    }
  }, []);

  // Function to Generate the Composite Image (Text + QR)
  const downloadCompositeImage = (item) => {
    const canvasId = `qr-${item.role.replace(/\s+/g, '-').toLowerCase()}`;
    const qrCanvas = document.getElementById(canvasId);

    if (!qrCanvas) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const width = 600;
    const height = 800;
    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.textAlign = 'center';

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(item.role, width / 2, 100);

    ctx.fillStyle = item.color;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(item.description, width / 2, 160);

    const qrSize = 400;
    ctx.drawImage(qrCanvas, (width - qrSize) / 2, 220, qrSize, qrSize);

    ctx.fillStyle = '#6B7280';
    ctx.font = '24px monospace';
    ctx.fillText(`${origin}${item.path}`, width / 2, 680);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(item.footer, width / 2, 730);

    const pngUrl = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    downloadLink.href = pngUrl;
    downloadLink.download = `${item.role}-Poster.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // 3. Render Loading State
  if (status === 'loading' || loading || !isAuthorized || hospCodeLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
        <div className="text-lg font-medium text-gray-600">Verifying access and domain...</div>
      </div>
    );
  }

  // Check if hospital is selected
  if (!hospCode) {
    return null; // Will redirect via useEffect
  }

  const userRole = session?.user?.role;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50">
      {/* Sidebar added for navigation consistency */}
      <Sidebar userRole={userRole} activePage="QR Codes" />

      <div className="flex-1 p-6 md:p-12">
        <div className="max-w-5xl mx-auto">
          <div className="mb-10 text-center">
            <div className="inline-flex items-center justify-center p-2 bg-blue-100 text-blue-700 rounded-full mb-4">
              <ShieldCheck size={20} className="mr-2" />
              <span className="text-xs font-bold uppercase tracking-wider">Authorized Access: {userRole}</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Hospital Access QR Codes</h1>
            <p className="text-gray-500 max-w-2xl mx-auto">
              Domain Detected: <span className="font-mono font-bold text-blue-600">{origin}</span>
            </p>
            <p className="text-gray-600 mt-2">
              Hospital Code: <span className="font-mono font-bold text-green-600">{hospCode}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {rolePaths.map((item) => {
              const fullUrl = `${origin}${item.path}`;
              const canvasId = `qr-${item.role.replace(/\s+/g, '-').toLowerCase()}`;

              return (
                <div key={item.role} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow duration-300 flex flex-col">

                  <div className="p-8 flex flex-col items-center flex-grow">
                    <h2 className="text-2xl font-bold text-gray-800 mb-2 text-center">{item.role}</h2>
                    <p className="text-lg font-medium mb-6 text-center" style={{ color: item.color }}>
                      {item.description}
                    </p>

                    <div className="bg-white p-2 rounded-xl border border-gray-100 mb-6 shadow-sm">
                      <QRCodeCanvas
                        id={canvasId}
                        value={fullUrl}
                        size={250}
                        level={"H"}
                        includeMargin={true}
                        fgColor={item.color}
                      />
                    </div>

                    <div className="bg-gray-50 px-4 py-2 rounded text-sm text-gray-500 font-mono border border-gray-100">
                      {item.path}
                    </div>
                  </div>

                  <div className="p-4 border-t border-gray-100 bg-gray-50 flex gap-3">
                    <button
                      onClick={() => downloadCompositeImage(item)}
                      className="flex-1 flex items-center justify-center gap-2 bg-gray-900 hover:bg-black text-white py-3 px-4 rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow"
                    >
                      <Download size={18} />
                      Download Poster
                    </button>

                    <a
                      href={fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center p-3 border border-gray-300 rounded-xl hover:bg-white text-gray-700 transition-colors bg-white shadow-sm"
                      title="Open Link"
                    >
                      <LinkIcon size={18} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientQrCodes;
