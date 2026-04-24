'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiEdit, FiTrash2, FiPlus, FiUser, FiMonitor, FiPhone, FiBriefcase } from 'react-icons/fi';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';
import Sidebar from '@/components/AdminSidebar';

export default function StaffManagementPage() {
  // --- State ---
  const [activeTab, setActiveTab] = useState('technicians'); // 'technicians' or 'receptionists'
  const [technicians, setTechnicians] = useState([]);
  const [receptionists, setReceptionists] = useState([]);
  const [pharmacists, setPharmacists] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const { data: session, status } = useSession();
  const { hospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();

  // --- Authentication Check ---
  useEffect(() => {
    if (status === 'loading') {
      setAuthLoading(true);
      return;
    }

    // Check if user is logged in and is admin
    if (status === 'unauthenticated' || !session?.user?.role) {
      router.push('/');
      return;
    }

    // Only allow admin access
    if (session.user.role !== 'admin') {
      router.push('/');
      return;
    }

    setAuthLoading(false);
  }, [status, session, router]);

  // Hospital selection check
  useEffect(() => {
    if (status === 'loading' || hospCodeLoading) return;
    if (!hospCode && status === 'authenticated' && session?.user?.role === 'admin') {
      router.push('/hospitals');
    }
  }, [hospCode, hospCodeLoading, status, session, router]);

  // --- Data Fetching (only runs after auth check) ---
  useEffect(() => {
    if (!hospCode || authLoading || status !== 'authenticated') {
      return;
    }

    if (!session?.user?.role || session.user.role !== 'admin') {
      return;
    }

    const fetchAllStaff = async () => {
      setIsLoading(true);
      try {
        const [techRes, recepRes, pharmRes] = await Promise.all([
          fetch(`/api/all-technicians/${hospCode}`),
          fetch(`/api/receptionists/${hospCode}`),
          fetch(`/api/all-pharmacists/${hospCode}`)
        ]);

        // Handle Technician Response
        if (!techRes.ok) {
          const err = await techRes.json();
          throw new Error(err.message || 'Failed to fetch technicians');
        }
        const techData = await techRes.json();

        // Handle Receptionist Response
        if (!recepRes.ok) {
          const err = await recepRes.json();
          throw new Error(err.message || 'Failed to fetch receptionists');
        }
        const recepData = await recepRes.json();

        // Handle Pharmacist Response
        if (!pharmRes.ok) {
          const err = await pharmRes.json();
          throw new Error(err.message || 'Failed to fetch pharmacists');
        }
        const pharmData = await pharmRes.json();

        setTechnicians(techData); 
        setReceptionists(recepData.data || []); 
        setPharmacists(pharmData);

        setError(null);
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllStaff();
  }, [hospCode, authLoading, status, session]);

  // --- Helper: Delete Orphan Image ---
  const deleteOrphanImage = async (publicId) => {
    if (!publicId) return;
    try {
      await fetch('/api/cloudinary-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ public_id: publicId }),
      });
      console.log(`Orphan image ${publicId} deleted.`);
    } catch (err) {
      console.error('Failed to clean up orphan image:', err);
    }
  };

  // --- Delete Handlers ---

  // Delete Technician
  const handleDeleteTechnician = async (email) => {
    if (!window.confirm(`Are you sure you want to delete technician: ${email}?`)) return;

    try {
      const response = await fetch(`/api/edit-technician/${hospCode}/${email}`, {
        method: 'DELETE',
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.message || 'Failed to delete');

      setTechnicians((prev) => prev.filter((t) => t.email !== email));
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  // Delete Pharmacist
  const handleDeletePharmacist = async (email) => {
    if (!window.confirm(`Are you sure you want to delete pharmacist: ${email}?`)) return;

    try {
      const response = await fetch(`/api/edit-pharmacist/${hospCode}/${email}`, {
        method: 'DELETE',
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.message || 'Failed to delete');

      setPharmacists((prev) => prev.filter((p) => p.email !== email));
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  // Delete Receptionist (Fully Implemented)
  const handleDeleteReceptionist = async (id, name, publicId) => {
    if (!window.confirm(`Are you sure you want to delete receptionist: ${name}?`)) return;

    try {
      // 1. Delete from Database
      const response = await fetch(`/api/receptionists/profile/${id}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to delete from database');
      }

      // 2. Clean up Cloudinary Image (if exists)
      if (publicId) {
        await deleteOrphanImage(publicId);
      }

      // 3. Update UI State
      setReceptionists((prev) => prev.filter((r) => r._id !== id));

    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  };

  // --- Render Helpers ---
  const renderLoading = () => (
    <Loader variant="inline" message="Loading staff data..." />
  );

  const renderAuthLoading = () => (
    <Loader variant="fullpage" message="Loading Dashboard..." submessage="Verifying admin credentials." />
  );

  const renderError = () => (
    <div className="text-center p-10">
      <div className="text-red-600 mb-4">
        <strong>Error:</strong> {error}
      </div>
      <Link href="/" className="text-blue-600 hover:text-blue-800 underline">
        ← Back to Home
      </Link>
    </div>
  );

  const renderCards = (data, type) => {
    if (data.length === 0) {
      return (
        <div className="col-span-full py-10 text-center text-gray-500 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
          No {type} found.
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        {data.map((person) => (
          <div key={person._id || person.id || person.email} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col relative group">
            {/* Status Badge */}
            <div className="absolute top-4 right-4">
              {person.isActive !== false ? (
                <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider font-bold rounded-full bg-emerald-50 text-[#019863] border border-emerald-100">
                  Active
                </span>
              ) : (
                <span className="px-2.5 py-1 text-[10px] uppercase tracking-wider font-bold rounded-full bg-red-50 text-red-600 border border-red-100">
                  Inactive
                </span>
              )}
            </div>

            <div className="flex items-center mb-4 mt-2">
              {person.profilePicture ? (
                <img src={person.profilePicture} alt={person.name} className="h-14 w-14 rounded-full object-cover border-2 border-gray-50 shadow-sm" />
              ) : (
                <div className="h-14 w-14 rounded-full bg-emerald-50 flex items-center justify-center text-xl font-bold text-[#019863] shadow-sm">
                  {person.name?.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="ml-4">
                <h3 className="text-base font-bold text-gray-900 group-hover:text-[#019863] transition-colors line-clamp-1">{person.name}</h3>
                <p className="text-xs font-medium text-gray-500 line-clamp-1">{person.email}</p>
              </div>
            </div>

            <div className="space-y-2 mb-6 flex-1">
              <div className="flex items-center text-sm text-gray-600">
                <FiPhone className="mr-2.5 text-gray-400" size={15} />
                <span>{person.phone || 'N/A'}</span>
              </div>
              <div className="flex items-center text-sm text-gray-600">
                <FiBriefcase className="mr-2.5 text-gray-400" size={15} />
                <span className="line-clamp-1">{person.department || 'N/A'} - {person.jobTitle || 'Staff'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-gray-50 mt-auto">
              <Link
                href={type === 'technicians' 
                  ? `/edit-technician/${person.email}` 
                  : type === 'pharmacists'
                  ? `/edit-pharmacist/${person.email}`
                  : `/receptionist/edit/${person._id || person.id}`} 
                className="flex items-center justify-center gap-2 flex-1 py-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors mr-2"
              >
                <FiEdit size={16} /> Edit
              </Link>
              <button
                onClick={() => {
                  if (type === 'technicians') {
                    handleDeleteTechnician(person.email);
                  } else if (type === 'pharmacists') {
                    handleDeletePharmacist(person.email);
                  } else {
                    handleDeleteReceptionist(
                      person._id || person.id, 
                      person.name, 
                      person.profilePicturePublicId
                    );
                  }
                }}
                className="flex items-center justify-center gap-2 flex-1 py-2 text-sm font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-xl transition-colors ml-2"
              >
                <FiTrash2 size={16} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  // --- Show loading while checking auth ---
  if (authLoading || status === 'loading' || hospCodeLoading) {
    return renderAuthLoading();
  }

  // No hospital selected
  if (!hospCode) {
    return null; // Will redirect via useEffect
  }

  // --- Main Render ---
  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-gray-50 font-sans">
      <Sidebar userRole="admin" activePage="Manage Staff" />
      <div className="flex-1 bg-white md:bg-gray-50 md:p-6 overflow-x-hidden">
        <div className="max-w-6xl mx-auto md:bg-white md:rounded-[2rem] md:shadow-sm md:border md:border-gray-100 p-5 md:p-8 mt-4 md:mt-0">
          
          {/* Admin Header */}
          <div className="mb-6 md:mb-8 border-b border-gray-100 pb-4">
            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 tracking-tight">Manage Staff</h1>
            <p className="text-sm text-gray-500 mt-1">Manage technicians, pharmacists, and receptionists for your hospital.</p>
          </div>

          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-8 gap-6">
            {/* Tabs - Modern Pill Design */}
            <div className="flex p-1 bg-gray-100/80 rounded-xl w-full md:w-auto overflow-x-auto hide-scrollbar">
              <button
                className={`flex-1 md:flex-none flex items-center justify-center py-2.5 px-6 font-semibold text-sm rounded-lg transition-all duration-200 whitespace-nowrap ${
                  activeTab === 'technicians'
                    ? 'bg-white text-[#019863] shadow-sm ring-1 ring-gray-200/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
                }`}
                onClick={() => setActiveTab('technicians')}
              >
                <FiMonitor className="mr-2 h-4 w-4" />
                Technicians
              </button>
              <button
                className={`flex-1 md:flex-none flex items-center justify-center py-2.5 px-6 font-semibold text-sm rounded-lg transition-all duration-200 whitespace-nowrap ${
                  activeTab === 'receptionists'
                    ? 'bg-white text-[#019863] shadow-sm ring-1 ring-gray-200/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
                }`}
                onClick={() => setActiveTab('receptionists')}
              >
                <FiUser className="mr-2 h-4 w-4" />
                Receptionists
              </button>
              <button
                className={`flex-1 md:flex-none flex items-center justify-center py-2.5 px-6 font-semibold text-sm rounded-lg transition-all duration-200 whitespace-nowrap ${
                  activeTab === 'pharmacists'
                    ? 'bg-white text-[#019863] shadow-sm ring-1 ring-gray-200/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
                }`}
                onClick={() => setActiveTab('pharmacists')}
              >
                <FiBriefcase className="mr-2 h-4 w-4" />
                Pharmacists
              </button>
            </div>
            
            {/* Add Buttons */}
            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-3 w-full xl:w-auto">
              <Link 
                href="/add-technician" 
                className="flex items-center justify-center bg-gray-900 text-white px-4 py-2.5 rounded-xl hover:bg-gray-800 transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <FiPlus className="mr-1.5 flex-shrink-0 h-4 w-4"/> 
                <span>Add Tech</span>
              </Link>
              
              <Link 
                href="/add-receptionist" 
                className="flex items-center justify-center bg-[#019863] text-white px-4 py-2.5 rounded-xl hover:bg-[#017a4f] transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <FiPlus className="mr-1.5 flex-shrink-0 h-4 w-4"/> 
                <span>Add Recep</span>
              </Link>

              <Link 
                href="/add-pharmacist" 
                className="flex items-center justify-center bg-indigo-600 text-white px-4 py-2.5 rounded-xl hover:bg-indigo-700 transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <FiPlus className="mr-1.5 flex-shrink-0 h-4 w-4"/> 
                <span>Add Pharm</span>
              </Link>

              <Link 
                href={`/technician/${hospCode}`} 
                className="flex items-center justify-center bg-white text-gray-700 border border-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <span>Tech Portal</span>
              </Link>

              <Link 
                href={`/receptionist/${hospCode}`} 
                className="flex items-center justify-center bg-white text-gray-700 border border-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <span>Recep Portal</span>
              </Link>

              <Link 
                href={`/pharmacist/${hospCode}`} 
                className="flex items-center justify-center bg-white text-gray-700 border border-gray-200 px-4 py-2.5 rounded-xl hover:bg-gray-50 transition-all shadow-sm hover:shadow active:scale-[0.98] font-semibold text-xs md:text-sm"
              >
                <span>Pharm Portal</span>
              </Link>
            </div>
          </div>

          {/* Content Area */}
          <div className="min-h-[400px]">
            {isLoading && renderLoading()}
            {error && !isLoading && renderError()}

            {!isLoading && !error && (
              activeTab === 'technicians' 
                ? renderCards(technicians, 'technicians')
                : activeTab === 'pharmacists'
                ? renderCards(pharmacists, 'pharmacists')
                : renderCards(receptionists, 'receptionists')
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
