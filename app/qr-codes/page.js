'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Link as LinkIcon, ShieldCheck, Loader2, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import Sidebar from '@/components/AdminSidebar';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const PatientQrCodes = () => {
  const { data: session, status } = useSession();
  const { hospCode, hospitalName, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();

  const [origin, setOrigin] = useState('');
  const [loading, setLoading] = useState(true);
  const [copiedPath, setCopiedPath] = useState(null);
  const [showAlternatives, setShowAlternatives] = useState(false);

  const allowedRoles = ['admin', 'doctor', 'technician', 'receptionist', 'pharmacist'];
  const isAuthorized = !!(session?.user?.role && allowedRoles.includes(session.user.role));

  // Generate dynamic paths with hospCode embedded
  const rolePaths = useMemo(() => {
    if (!hospCode) return [];
    return [
      {
        role: 'Visit Hospital',
        path: `/hospitals/home-redirect/${hospCode}`, // New direct hospital link - auto selects hospital & redirects to Home
        color: '#8B5CF6', // Purple
        description: 'Scan to Visit Hospital Home',
        footer: 'Hospital Home Page'
      },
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
  }, [hospCode]);

  const twilioPhone = process.env.NEXT_PUBLIC_TWILIO_PHONE_NUMBER ? process.env.NEXT_PUBLIC_TWILIO_PHONE_NUMBER.replace(/\D/g, '') : '';
  const whatsappUrl = `https://wa.me/${twilioPhone}?text=${hospCode}`;

  const whatsappItem = useMemo(() => {
    if (!hospCode) return null;
    return {
      role: 'WhatsApp Bot Access',
      path: whatsappUrl,
      isExternal: true,
      color: '#25D366', // WhatsApp Green
      description: 'Scan to interact with Hospital Bot',
      footer: 'Hospital Automated Assistant'
    };
  }, [hospCode, whatsappUrl]);

  // 1. Handle Authentication and Authorization Routing
  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      router.push('/');
      return;
    }

    if (!isAuthorized) {
      router.push('/'); // Redirect if role is not allowed
    }
  }, [status, isAuthorized, router]);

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

  // Copy to clipboard helper
  const handleCopyLink = (url, role) => {
    navigator.clipboard.writeText(url).then(() => {
      setCopiedPath(role);
      setTimeout(() => setCopiedPath(null), 2000);
    });
  };

  // Function to Generate a High-Resolution Composite Image (Text + QR)
  const downloadCompositeImage = (item) => {
    const canvasId = `qr-${item.role.replace(/\s+/g, '-').toLowerCase()}`;
    const qrCanvas = document.getElementById(canvasId);

    if (!qrCanvas) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // High resolution canvas for sharp printing
    const width = 1200;
    const height = 1600;
    canvas.width = width;
    canvas.height = height;

    // Background fill
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // Decorative Borders
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 14;
    ctx.strokeRect(35, 35, width - 70, height - 70);

    ctx.strokeStyle = '#F3F4F6';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, width - 104, height - 104);

    ctx.textAlign = 'center';

    // Hospital Name (if available)
    if (hospitalName) {
      ctx.fillStyle = '#4B5563';
      ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
      ctx.fillText(hospitalName.toUpperCase(), width / 2, 130);
    }

    // Role Title
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 64px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.role, width / 2, 230);

    // Description
    ctx.fillStyle = item.color;
    ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.description, width / 2, 320);

    // QR Code Container Box
    ctx.fillStyle = '#F9FAFB';
    const boxSize = 840;
    const boxX = (width - boxSize) / 2;
    const boxY = 390;
    ctx.fillRect(boxX, boxY, boxSize, boxSize);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxSize, boxSize);

    // Draw the QR Code image scaled
    const qrSize = 740;
    ctx.drawImage(qrCanvas, (width - qrSize) / 2, boxY + 50, qrSize, qrSize);

    // Instructions
    ctx.fillStyle = '#6B7280';
    ctx.font = '500 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('Scan QR code to access the page directly', width / 2, 1310);

    // Dynamic URL
    ctx.fillStyle = '#2563EB';
    ctx.font = 'bold 34px system-ui, -apple-system, monospace';
    const displayUrl = item.isExternal ? item.path : `${origin}${item.path}`;
    ctx.fillText(displayUrl, width / 2, 1390);

    // Footer Text
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.footer, width / 2, 1480);

    // Trigger Download
    const pngUrl = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    downloadLink.href = pngUrl;
    downloadLink.download = `${hospitalName ? hospitalName.replace(/\s+/g, '-') + '-' : ''}${item.role.replace(/\s+/g, '-')}-Poster.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // 3. Render Loading State
  if (status === 'loading' || loading || hospCodeLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-4" />
        <div className="text-lg font-medium text-gray-600">Verifying access and domain...</div>
      </div>
    );
  }

  // Check if authorized, if not let the useEffect redirect
  if (!isAuthorized || !hospCode) {
    return null;
  }

  const userRole = session?.user?.role;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-50/50">
      {/* Sidebar navigation */}
      <Sidebar userRole={userRole} activePage="QR Codes" />

      <div className="flex-1 p-6 md:p-12">
        <div className="max-w-5xl mx-auto">
          {/* Header section with modern background blur / backdrop card styling */}
          <div className="mb-10 text-center bg-white border border-slate-100 rounded-3xl p-8 shadow-sm backdrop-blur-md">
            <div className="inline-flex items-center justify-center p-2 bg-blue-50 text-blue-700 rounded-full mb-4 px-4 py-1.5 border border-blue-100/50">
              <ShieldCheck size={16} className="mr-2 animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-wider">Authorized Access: {userRole}</span>
            </div>
            {hospitalName && (
              <h2 className="text-sm font-bold tracking-widest text-slate-400 uppercase mb-1">{hospitalName}</h2>
            )}
            <h1 className="text-3xl font-extrabold text-slate-900 mb-3 tracking-tight">Hospital Access QR Codes</h1>

            <div className="flex flex-wrap items-center justify-center gap-4 text-sm mt-4">
              <span className="bg-slate-100/80 px-3 py-1.5 rounded-lg text-slate-600 font-medium">
                Domain: <span className="font-mono font-semibold text-blue-600">{origin}</span>
              </span>
              <span className="bg-emerald-50 px-3 py-1.5 rounded-lg text-emerald-700 font-medium border border-emerald-100">
                Hospital Code: <span className="font-mono font-bold">{hospCode}</span>
              </span>
            </div>
          </div>

          {/* Primary WhatsApp QR Code */}
          {whatsappItem && (
            <div className="max-w-2xl mx-auto mb-12">
              <div key={whatsappItem.role} className="bg-white rounded-3xl shadow-md border-2 border-[#25D366]/20 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group">
                <div className="p-8 flex flex-col items-center flex-grow">
                  <span className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-2">{whatsappItem.footer}</span>
                  <h2 className="text-2xl font-bold text-slate-800 mb-1 text-center">{whatsappItem.role}</h2>
                  <p className="text-sm font-medium mb-6 text-center" style={{ color: whatsappItem.color }}>
                    {whatsappItem.description}
                  </p>

                  <div className="bg-white p-4 rounded-2xl border border-slate-100 mb-6 shadow-sm group-hover:border-slate-200 transition-colors">
                    <QRCodeCanvas
                      id={`qr-${whatsappItem.role.replace(/\s+/g, '-').toLowerCase()}`}
                      value={whatsappItem.path}
                      size={280}
                      level={"H"}
                      includeMargin={true}
                      fgColor={whatsappItem.color}
                    />
                  </div>

                  <div className="bg-slate-50 px-4 py-2.5 rounded-xl text-xs text-slate-500 font-mono border border-slate-100 w-full text-center overflow-x-auto whitespace-nowrap scrollbar-thin">
                    {whatsappItem.path}
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-2">
                  <button
                    onClick={() => downloadCompositeImage(whatsappItem)}
                    className="flex-1 flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1DA851] text-white py-3 px-4 rounded-2xl text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
                  >
                    <Download size={16} />
                    Download Poster
                  </button>

                  <button
                    onClick={() => handleCopyLink(whatsappItem.path, whatsappItem.role)}
                    className={`flex items-center justify-center p-3 border rounded-2xl transition-all shadow-sm active:scale-[0.95] ${copiedPath === whatsappItem.role
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    title="Copy URL"
                  >
                    {copiedPath === whatsappItem.role ? <Check size={18} /> : <Copy size={18} />}
                  </button>

                  <a
                    href={whatsappItem.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center p-3 border border-slate-200 rounded-2xl hover:bg-slate-100 text-slate-600 transition-all bg-white shadow-sm active:scale-[0.95]"
                    title="Open Link"
                  >
                    <LinkIcon size={18} />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Expandable Alternatives Section */}
          <div className="max-w-4xl mx-auto">
            <button 
              onClick={() => setShowAlternatives(!showAlternatives)}
              className="w-full flex items-center justify-between p-6 bg-white border border-slate-200 rounded-2xl shadow-sm hover:bg-slate-50 transition-colors focus:outline-none mb-6"
            >
              <div className="flex flex-col text-left">
                <span className="text-lg font-bold text-slate-800">Alternative Direct Links</span>
                <span className="text-sm text-slate-500">View direct web links for Dashboard, Registration, and Hospital Home</span>
              </div>
              <div className="p-2 bg-slate-100 rounded-full text-slate-600">
                {showAlternatives ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
              </div>
            </button>

            {showAlternatives && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12 animate-in slide-in-from-top-4 fade-in duration-300">
                {rolePaths.map((item) => {
                  const fullUrl = item.isExternal ? item.path : `${origin}${item.path}`;
                  const canvasId = `qr-${item.role.replace(/\s+/g, '-').toLowerCase()}`;
                  const isCopied = copiedPath === item.role;

                  return (
                    <div key={item.role} className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col group">

                      <div className="p-8 flex flex-col items-center flex-grow">
                        <span className="text-xs font-bold tracking-widest text-slate-400 uppercase mb-2">{item.footer}</span>
                        <h2 className="text-2xl font-bold text-slate-800 mb-1 text-center">{item.role}</h2>
                        <p className="text-sm font-medium mb-6 text-center" style={{ color: item.color }}>
                          {item.description}
                        </p>

                        <div className="bg-white p-4 rounded-2xl border border-slate-100 mb-6 shadow-sm group-hover:border-slate-200 transition-colors">
                          <QRCodeCanvas
                            id={canvasId}
                            value={fullUrl}
                            size={220}
                            level={"H"}
                            includeMargin={true}
                            fgColor={item.color}
                          />
                        </div>

                        <div className="bg-slate-50 px-4 py-2.5 rounded-xl text-xs text-slate-500 font-mono border border-slate-100 w-full text-center overflow-x-auto whitespace-nowrap scrollbar-thin">
                          {item.path}
                        </div>
                      </div>

                      {/* Actions Footer */}
                      <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-2">
                        <button
                          onClick={() => downloadCompositeImage(item)}
                          className="flex-1 flex items-center justify-center gap-2 bg-slate-900 hover:bg-black text-white py-3 px-4 rounded-2xl text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
                        >
                          <Download size={16} />
                          Download Poster
                        </button>

                        <button
                          onClick={() => handleCopyLink(fullUrl, item.role)}
                          className={`flex items-center justify-center p-3 border rounded-2xl transition-all shadow-sm active:scale-[0.95] ${isCopied
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                            : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          title="Copy URL"
                        >
                          {isCopied ? <Check size={18} /> : <Copy size={18} />}
                        </button>

                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center p-3 border border-slate-200 rounded-2xl hover:bg-slate-100 text-slate-600 transition-all bg-white shadow-sm active:scale-[0.95]"
                          title="Open Link"
                        >
                          <LinkIcon size={18} />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PatientQrCodes;

