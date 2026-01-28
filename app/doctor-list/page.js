'use client'
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, Calendar, Clock, Star } from 'lucide-react';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

const DoctorsListPage = () => {
  const { hospCode, isLoading: hospCodeLoading } = useHospCode();
  const router = useRouter();
  
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    specialization: '',
    availability: '',
    search: ''
  });

  const specializations = [
    'All',
    'Cardiology',
    'Dermatology',
    'Orthopedics',
    'Pediatrics',
    'Neurology'
  ];

  // Check hospital selection
  useEffect(() => {
    if (hospCodeLoading) return;
    if (!hospCode) {
      router.push('/hospitals');
    }
  }, [hospCode, hospCodeLoading, router]);

  useEffect(() => {
    if (hospCode) {
      fetchDoctors();
    }
  }, [hospCode]);

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/get-doctors/${hospCode}`);
      const data = await response.json();
      setDoctors(Array.isArray(data) ? data : []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      setDoctors([]);
      setLoading(false);
    }
  };

  const filteredDoctors = doctors.filter(doctor => {
    const matchesSearch = doctor.name.toLowerCase().includes(filters.search.toLowerCase()) ||
      doctor.specialization.toLowerCase().includes(filters.search.toLowerCase());
    
    const matchesSpecialization = filters.specialization === '' || 
      filters.specialization === 'All' ||
      doctor.specialization === filters.specialization;

    const matchesAvailability = filters.availability === '' ||
      doctor.availability?.days?.includes(filters.availability);

    return matchesSearch && matchesSpecialization && matchesAvailability;
  });

  const handleBookAppointment = async (doctorId) => {
    // Implementation would go here based on your booking system
    console.log('Booking appointment with doctor:', doctorId);
  };

  // Loading state
  if (loading || hospCodeLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#019863] mx-auto mb-4"></div>
          <p className="text-gray-600">Loading doctors...</p>
        </div>
      </div>
    );
  }

  // No hospital selected
  if (!hospCode) {
    return null; // Will redirect via useEffect
  }

  return (
    <div className="min-h-screen bg-white font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Find Your Doctor</h1>
          <p className="text-gray-600">Book appointments with the best doctors</p>
        </div>

        {/* Search and Filter Section */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Search doctors by name or specialization"
                className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#F4EFE6] border-none"
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              />
            </div>

            {/* Specialization Filter */}
            <select
              className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none"
              value={filters.specialization}
              onChange={(e) => setFilters(prev => ({ ...prev, specialization: e.target.value }))}
            >
              <option value="">Select Specialization</option>
              {specializations.map(spec => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>

            {/* Day Filter */}
            <select
              className="w-full px-4 py-2 rounded-lg bg-[#F4EFE6] border-none"
              value={filters.availability}
              onChange={(e) => setFilters(prev => ({ ...prev, availability: e.target.value }))}
            >
              <option value="">Select Day</option>
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                <option key={day} value={day}>{day}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Doctors List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doctor) => (
            <div key={doctor._id} className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 hover:shadow-md transition-shadow">
              <div className="p-6">
                {/* Doctor Header */}
                <div className="flex items-center mb-4">
                  <div className="relative w-16 h-16 mr-4">
                    <Image
                      src={doctor.profilePicture || 'https://placehold.co/64x64/E0E0E0/6C6C6C?text=Dr'}
                      alt={doctor.name}
                      fill
                      className="rounded-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900">{doctor.name}</h3>
                    <p className="text-[#019863]">{doctor.specialization}</p>
                  </div>
                </div>

                {/* Doctor Info */}
                <div className="space-y-3 mb-4">
                  <div className="flex items-center text-gray-600">
                    <Star className="w-4 h-4 mr-2" />
                    <span>{doctor.experience} years experience</span>
                  </div>
                  {doctor.availability?.days && doctor.availability.days.length > 0 && (
                    <div className="flex items-center text-gray-600">
                      <Calendar className="w-4 h-4 mr-2" />
                      <span className="text-sm">{doctor.availability.days.join(', ')}</span>
                    </div>
                  )}
                  {doctor.availability?.timeSlots && doctor.availability.timeSlots.length > 0 && (
                    <div className="flex items-center text-gray-600">
                      <Clock className="w-4 h-4 mr-2" />
                      <span className="text-sm">{doctor.availability.timeSlots.join(', ')}</span>
                    </div>
                  )}
                </div>

                {/* Qualifications */}
                <div className="mb-4">
                  <p className="text-sm text-gray-600">{doctor.qualification}</p>
                </div>

                {/* Book Button */}
                <button
                  onClick={() => handleBookAppointment(doctor._id)}
                  className="w-full px-4 py-2 rounded-full bg-[#019863] text-white font-semibold hover:bg-[#017a4f] transition-colors"
                >
                  Book Appointment
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* No Results Message */}
        {!loading && filteredDoctors.length === 0 && (
          <div className="text-center py-8">
            <p className="text-gray-600">No doctors found matching your criteria</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorsListPage;
