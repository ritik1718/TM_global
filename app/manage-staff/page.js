'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FiEdit, FiTrash2, FiPlus, FiUser, FiMonitor } from 'react-icons/fi';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

export default function StaffManagementPage() {
  // --- State ---
  const [activeTab, setActiveTab] = useState('technicians'); // 'technicians' or 'receptionists'
  const [technicians, setTechnicians] = useState([]);
  const [receptionists, setReceptionists] = useState([]);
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
        const [techRes, recepRes] = await Promise.all([
          fetch(`/api/all-technicians/${hospCode}`),
          fetch(`/api/receptionists/${hospCode}`) 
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

        setTechnicians(techData); 
        setReceptionists(recepData.data || []); 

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
    <div className="flex justify-center items-center min-h-[400px]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-lg text-gray-600">Loading staff data...</p>
      </div>
    </div>
  );

  const renderAuthLoading = () => (
    <div className="flex justify-center items-center min-h-screen">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto mb-4"></div>
        <p className="text-lg text-green-600 font-semibold">Loading Dashboard...</p>
      </div>
    </div>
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

  const renderTable = (data, type) => {
    if (data.length === 0) {
      return (
        <tr>
          <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
            No {type} found.
          </td>
        </tr>
      );
    }

    return data.map((person) => (
      <tr key={person._id || person.id || person.email} className="hover:bg-gray-50">
        {/* Name & Email */}
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="flex items-center">
            {/* Show Profile Pic if available */}
            {person.profilePicture ? (
              <img src={person.profilePicture} alt="" className="h-8 w-8 rounded-full mr-3 object-cover border" />
            ) : (
              <div className="h-8 w-8 rounded-full mr-3 bg-gray-200 flex items-center justify-center text-xs text-gray-500">
                N/A
              </div>
            )}
            <div>
              <div className="text-sm font-medium text-gray-900">{person.name}</div>
              <div className="text-sm text-gray-500">{person.email}</div>
            </div>
          </div>
        </td>

        {/* Contact */}
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="text-sm text-gray-900">{person.phone}</div>
        </td>

        {/* Role */}
        <td className="px-6 py-4 whitespace-nowrap">
          <div className="text-sm font-medium text-gray-900">{person.department}</div>
          <div className="text-sm text-gray-500">{person.jobTitle}</div>
        </td>

        {/* Status */}
        <td className="px-6 py-4 whitespace-nowrap">
          {person.isActive !== false ? (
            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
              Active
            </span>
          ) : (
            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">
              Inactive
            </span>
          )}
        </td>

        {/* Actions */}
        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-4">
          <Link
            href={type === 'technicians' 
              ? `/edit-technician/${person.email}` 
              : `/receptionist/edit/${person._id || person.id}`} 
            className="text-indigo-600 hover:text-indigo-900"
            title="Edit"
          >
            <FiEdit className="h-5 w-5 inline" />
          </Link>

          <button
            onClick={() => {
              if (type === 'technicians') {
                handleDeleteTechnician(person.email);
              } else {
                handleDeleteReceptionist(
                  person._id || person.id, 
                  person.name, 
                  person.profilePicturePublicId
                );
              }
            }}
            className="text-red-600 hover:text-red-900"
            title="Delete"
          >
            <FiTrash2 className="h-5 w-5 inline" />
          </button>
        </td>
      </tr>
    ));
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
    <div className="container mx-auto max-w-7xl p-4">
      {/* Admin Header */}
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Staff Management (Admin Only)</h1>
            <p className="text-gray-600">
              Welcome, <strong>{session?.user?.name || 'Admin'}</strong> | 
              <Link href="/" className="ml-2 text-blue-600 hover:text-blue-800 underline">
                Logout
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4 md:mb-0">
          Manage Staff
        </h2>
        
        {/* Add Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link 
            href="/add-technician" 
            className="flex items-center justify-center bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition-colors shadow-sm hover:shadow-md font-medium text-sm"
          >
            <FiPlus className="mr-2 flex-shrink-0"/> 
            <span>Add Technician</span>
          </Link>
          
          <Link 
            href="/add-receptionist" 
            className="flex items-center justify-center bg-[#019863] text-white px-4 py-2.5 rounded-lg hover:bg-[#017a4f] transition-colors shadow-sm hover:shadow-md font-medium text-sm"
          >
            <FiPlus className="mr-2 flex-shrink-0"/> 
            <span>Add Receptionist</span>
          </Link>

          <Link 
            href={`/technician/${hospCode}`} 
            className="flex items-center justify-center bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition-colors shadow-sm hover:shadow-md font-medium text-sm"
          >
            <span>Technician Portal</span>
          </Link>

          <Link 
            href={`/receptionist/${hospCode}`} 
            className="flex items-center justify-center bg-[#019863] text-white px-4 py-2.5 rounded-lg hover:bg-[#017a4f] transition-colors shadow-sm hover:shadow-md font-medium text-sm"
          >
            <span>Receptionist Portal</span>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6">
        <button
          className={`flex items-center py-2 px-6 font-medium text-sm focus:outline-none transition-colors duration-200 ${
            activeTab === 'technicians'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('technicians')}
        >
          <FiMonitor className="mr-2" />
          Technicians
        </button>
        <button
          className={`flex items-center py-2 px-6 font-medium text-sm focus:outline-none transition-colors duration-200 ${
            activeTab === 'receptionists'
              ? 'border-b-2 border-[#019863] text-[#019863]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
          onClick={() => setActiveTab('receptionists')}
        >
          <FiUser className="mr-2" />
          Receptionists
        </button>
      </div>

      {/* Content Area */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden min-h-[400px]">
        {isLoading && renderLoading()}
        {error && !isLoading && renderError()}

        {!isLoading && !error && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Role
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {activeTab === 'technicians' 
                  ? renderTable(technicians, 'technicians')
                  : renderTable(receptionists, 'receptionists')
                }
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
