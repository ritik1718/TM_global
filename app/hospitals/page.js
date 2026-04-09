// Hospital Search Page - Inspired by Mayo Clinic & Cleveland Clinic designs
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Link from 'next/link';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// ─── All Stories Data ───────────────────────────────────────────────────────
const ALL_STORIES = [
  {
    id: 'guide',
    label: '🗺️ Platform Guide',
    tagline: 'How does everything work here?',
    colorFrom: 'from-emerald-600',
    colorTo: 'to-teal-700',
    accentBg: 'bg-emerald-50',
    accentBorder: 'border-emerald-400',
    accentText: 'text-emerald-900',
    leftBg: 'from-blue-100 to-indigo-50',
    rightBg: 'from-emerald-100 to-teal-50',
    dotActive: 'bg-emerald-500',
    dotDone: 'bg-emerald-300',
    scenes: [
      { role: 'Doctor', avatar: '👨‍⚕️', name: 'Dr. Smith', text: "Hello! As a hospital staff member, how do I access my personalized dashboard?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Hi Dr. Smith! Just search & select your hospital below. Your role is automatically verified using the Owner's records!", position: 'right' },
      { role: 'Technician', avatar: '🧑‍🔬', name: 'Tech Alex', text: "Wait, what if my role isn't showing up after I select the hospital?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Good question! Ask your Hospital Admin. They might need to update your email in the system, or you just selected the wrong hospital.", position: 'right' },
      { role: 'Guest', avatar: '🧑‍💻', name: 'Guest User', text: "I'm just exploring. How do I book appointments or open my own hospital here?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "To explore: click 'Select' on any hospital to view doctors and services! To register your own: click the 'Open Your Own Hospital' button below.", position: 'right' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "If things get tricky, check out our official video tutorial — it's a quick guide to everything!", link: "https://www.youtube.com/watch?v=WgWXxpF7yy4", position: 'right' }
    ]
  },
  {
    id: 'patient',
    label: '🩺 Patient Journey',
    tagline: 'Why should I use this platform?',
    colorFrom: 'from-blue-600',
    colorTo: 'to-indigo-700',
    accentBg: 'bg-blue-50',
    accentBorder: 'border-blue-400',
    accentText: 'text-blue-900',
    leftBg: 'from-rose-100 to-pink-50',
    rightBg: 'from-blue-100 to-indigo-50',
    dotActive: 'bg-blue-500',
    dotDone: 'bg-blue-300',
    scenes: [
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "Why should I use this platform for booking? I already carry my reports to every hospital visit...", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Hi Riya! Here's the thing — all your hospital data is stored securely, completely FREE. No subscription, no hidden cost. Ever. 🎉", position: 'right' },
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "That sounds great, but what about all my prescriptions and lab reports? I'm so tired of carrying them everywhere!", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "You'll never carry paper reports again! Every prescription, X-ray, MRI, and lab report is stored hospital-by-hospital in your personal account. It's all there, anytime, anywhere. 📁", position: 'right' },
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "But wait — can the doctors or hospital staff see all my private medical data? That worries me...", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Your privacy is sacred to us 🔒. ONLY your treating doctor and the hospital owner can access your data — and only with your consent. No one else can peek.", position: 'right' },
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "Interesting! What about keeping track of my health over time?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "We're building YOUR personal health dashboard 🏥. It shows your full medical history so your doctor can see every past treatment instantly — reducing wrong diagnoses and medical errors significantly.", position: 'right' },
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "And my appointments? I always forget the time and date!", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "All your appointments are shown right on your dashboard with dates & times — no more missed visits or long waiting room surprises. ⏰ Your time matters!", position: 'right' },
      { role: 'Patient', avatar: '🧑‍🦱', name: 'Riya', text: "What if I need to see a specialist and transfer from one doctor to another? Do I need to redo all my scans?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Absolutely not! You can transfer from one doctor to another with a single click. The accepting doctor instantly gets your full history — X-rays, MRI, reports, everything. No repeat scans, no wasted money. 🚀", position: 'right' }
    ]
  },
  {
    id: 'hospital',
    label: '🏥 Hospital & Doctors',
    tagline: 'Why choose this platform for our hospital?',
    colorFrom: 'from-violet-600',
    colorTo: 'to-purple-700',
    accentBg: 'bg-violet-50',
    accentBorder: 'border-violet-400',
    accentText: 'text-violet-900',
    leftBg: 'from-amber-100 to-orange-50',
    rightBg: 'from-violet-100 to-purple-50',
    dotActive: 'bg-violet-500',
    dotDone: 'bg-violet-300',
    scenes: [
      { role: 'Hospital Owner', avatar: '🏛️', name: 'Dr. Mehta', text: "We're a small clinic. Why should we choose this platform? We don't want to pay for expensive hospital software.", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Dr. Mehta, great news! We offer a completely FREE plan — 2 Doctors + 2 Technicians + 2 Receptionists + up to 100 patients. Zero cost to get started and organized! 🎁", position: 'right' },
      { role: 'Hospital Owner', avatar: '🏛️', name: 'Dr. Mehta', text: "That's generous! But how does it help us manage day-to-day operations?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Everything becomes seamless — patient data is organized automatically, you can give patients accurate appointment times, and all records are saved digitally. Reschedule any appointment from anywhere, anytime. 📅", position: 'right' },
      { role: 'Doctor', avatar: '👨‍⚕️', name: 'Dr. Patel', text: "As a doctor, can I see what's happening across the entire hospital?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Hospital owners get a single powerful dashboard showing every activity. Data is visualized by week or month — helping management make better, faster decisions. 📊", position: 'right' },
      { role: 'Hospital Owner', avatar: '🏛️', name: 'Dr. Mehta', text: "Can I control what each staff member sees and does?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Absolutely! Admins add doctors, technicians & receptionists. Each role has its own dedicated portal — they only see and do what's relevant to their job. No unauthorized data access. 🔐", position: 'right' },
      { role: 'Doctor', avatar: '👨‍⚕️', name: 'Dr. Patel', text: "What if a patient needs care from multiple doctors simultaneously?", position: 'left' },
      { role: 'Guide', avatar: '👩‍💼', name: 'Your Guide', text: "Doctors can use the Collaborator feature! Invite other specialists to co-manage a patient's case. Multiple doctors, one shared view, better outcomes for your patient. 🤝", position: 'right' }
    ]
  }
];

// ─── Single Story Panel ──────────────────────────────────────────────────────
const StoryPanel = ({ story, isActive, onClose }) => {
    const [currentScene, setCurrentScene] = useState(0);
    const [displayedText, setDisplayedText] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    const activeLine = story.scenes[currentScene];

    const getLeftAvatar = () => {
        for (let i = currentScene; i >= 0; i--) {
            if (story.scenes[i].position === 'left') return story.scenes[i];
        }
        return story.scenes[0];
    };
    const leftAvatarInfo = getLeftAvatar();

    const getRightAvatar = () => {
        for (let i = currentScene; i >= 0; i--) {
            if (story.scenes[i].position === 'right') return story.scenes[i];
        }
        return { avatar: '👩‍💼', name: 'Your Guide', role: 'Guide' };
    };
    const rightAvatarInfo = getRightAvatar();

    useEffect(() => {
        if (!isActive) return;
        setIsTyping(true);
        setDisplayedText('');
        const fullText = activeLine.text;
        let charIndex = 0;
        let interval;
        const timeout = setTimeout(() => {
            interval = setInterval(() => {
                charIndex++;
                setDisplayedText(fullText.slice(0, charIndex));
                if (charIndex >= fullText.length) { clearInterval(interval); setIsTyping(false); }
            }, 22);
        }, 120);
        return () => { clearTimeout(timeout); if (interval) clearInterval(interval); };
    }, [currentScene, isActive]);

    // Auto-advance
    useEffect(() => {
        if (!isTyping && isActive && currentScene < story.scenes.length - 1) {
            const t = setTimeout(() => setCurrentScene(p => p + 1), 10000);
            return () => clearTimeout(t);
        }
    }, [isTyping, isActive, currentScene]);

    const handleNext = () => {
        if (isTyping) { setDisplayedText(activeLine.text); setIsTyping(false); }
        else if (currentScene < story.scenes.length - 1) setCurrentScene(p => p + 1);
    };
    const handlePrev = () => { if (currentScene > 0) setCurrentScene(p => p - 1); };
    const handleReset = () => setCurrentScene(0);

    return (
        <div className="bg-white/95 backdrop-blur-xl border border-gray-100 rounded-2xl shadow-2xl relative flex flex-col" style={{minHeight:'420px'}}>
            {/* Story scene stage */}
            <div className="flex-1 relative px-4 sm:px-10 pt-6 pb-2">
                <div className="flex justify-between items-end" style={{minHeight:'220px'}}>
                    {/* Left character */}
                    <div className={`flex flex-col items-center transition-all duration-500 ${activeLine.position==='left'?'scale-110 opacity-100 z-10':'scale-90 opacity-55 z-0'}`} style={{position:'relative'}}>
                        {activeLine.position === 'left' && (
                            <div className={`absolute bg-white border-2 ${story.accentBorder.replace('border-','border-').replace('400','200')} rounded-2xl rounded-bl-none shadow-xl p-4 z-30`}
                                style={{bottom:'100%', marginBottom:'12px', left:0, width:'clamp(200px, 45vw, 310px)'}}>
                                <p className="text-gray-800 text-sm font-medium leading-relaxed">
                                    {displayedText}
                                    <span className={`inline-block w-1.5 h-4 bg-emerald-500 ml-0.5 ${isTyping?'animate-pulse':'hidden'}`}></span>
                                </p>
                            </div>
                        )}
                        <div className={`w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-tr ${story.leftBg} rounded-full border-4 border-white shadow-lg flex items-center justify-center text-4xl sm:text-5xl mb-2`}>
                            {leftAvatarInfo.avatar}
                        </div>
                        <span className="text-xs font-bold text-gray-800 bg-white px-3 py-1 rounded-full shadow-sm">{leftAvatarInfo.name}</span>
                        <span className="text-xs text-gray-400 mt-0.5 uppercase tracking-wide">{leftAvatarInfo.role}</span>
                    </div>

                    {/* Right character (Guide) */}
                    <div className={`flex flex-col items-center transition-all duration-500 ${activeLine.position==='right'?'scale-110 opacity-100 z-10':'scale-90 opacity-55 z-0'}`} style={{position:'relative'}}>
                        {activeLine.position === 'right' && (
                            <div className={`absolute ${story.accentBg} border-2 ${story.accentBorder} rounded-2xl rounded-br-none shadow-xl p-4 z-30`}
                                style={{bottom:'100%', marginBottom:'12px', right:0, width:'clamp(200px, 45vw, 310px)'}}>
                                <p className={`${story.accentText} text-sm font-medium leading-relaxed`}>
                                    {displayedText}
                                    <span className={`inline-block w-1.5 h-4 bg-violet-500 ml-0.5 ${isTyping?'animate-pulse':'hidden'}`}></span>
                                </p>
                                {activeLine.link && !isTyping && (
                                    <a href={activeLine.link} target="_blank" rel="noopener noreferrer"
                                        className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition-all w-full justify-center shadow-md">
                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zM8 7l5 3-5 3V7z" /></svg>
                                        Watch Tutorial
                                    </a>
                                )}
                            </div>
                        )}
                        <div className={`w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-tr ${story.rightBg} rounded-full border-4 border-white shadow-lg flex items-center justify-center text-4xl sm:text-5xl mb-2`}>
                            {rightAvatarInfo.avatar}
                        </div>
                        <span className="text-xs font-bold text-gray-700 bg-gray-100 px-3 py-1 rounded-full shadow-sm">{rightAvatarInfo.name}</span>
                        <span className="text-xs text-gray-400 mt-0.5 uppercase tracking-wide">{rightAvatarInfo.role}</span>
                    </div>
                </div>
            </div>

            {/* Scene counter & controls */}
            <div className="px-4 sm:px-10 pb-5 pt-4 border-t border-gray-100 flex items-center justify-between flex-wrap gap-3">
                {/* Dots */}
                <div className="flex gap-1.5 flex-wrap">
                    {story.scenes.map((_, idx) => (
                        <div key={idx} onClick={() => !isTyping && setCurrentScene(idx)}
                            className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${idx===currentScene?`w-8 ${story.dotActive}`:idx<currentScene?`w-3 ${story.dotDone} opacity-70`:'w-3 bg-gray-200 hover:bg-gray-300'}`}/>
                    ))}
                </div>
                {/* Buttons */}
                <div className="flex items-center gap-2">
                    <button onClick={handleReset} className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition-colors" title="Restart">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                    </button>
                    <button onClick={handlePrev} disabled={currentScene===0}
                        className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                        Back
                    </button>
                    {currentScene < story.scenes.length - 1 ? (
                        <button onClick={handleNext}
                            className={`px-5 py-2 text-sm font-bold text-white bg-gradient-to-r ${story.colorFrom} ${story.colorTo} rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 active:scale-95 min-w-[110px] justify-center`}>
                            {isTyping ? 'Skip' : 'Next'}
                            {!isTyping && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7"/></svg>}
                        </button>
                    ) : (
                        <button onClick={onClose}
                            className="px-5 py-2 text-sm font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors min-w-[110px]">
                            ✓ Done
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// ─── Master Interactive Story Guide (3 stories) ──────────────────────────────
const InteractiveStoryGuide = ({ sessionStatus }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [activeStory, setActiveStory] = useState(0);

    useEffect(() => {
        if (sessionStatus === 'unauthenticated') setIsOpen(true);
    }, [sessionStatus]);

    return (
        <div className="max-w-4xl mx-auto mb-8">
            {/* ── Catchy Header Banner ── */}
            <button
                onClick={() => setIsOpen(o => !o)}
                className="w-full group relative overflow-hidden rounded-2xl shadow-xl hover:shadow-2xl transition-all duration-300"
            >
                {/* Animated gradient background */}
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-700 opacity-95"/>
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,255,255,0.15),transparent_60%)]" />
                <div className="relative flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-5">
                    <div className="flex items-center gap-4">
                        <div className="flex -space-x-2">
                            {['🩺','🏥','👩‍💼'].map((e,i)=>(
                                <span key={i} className="w-10 h-10 rounded-full bg-white/20 border-2 border-white/30 flex items-center justify-center text-xl backdrop-blur-sm" style={{zIndex:3-i}}>{e}</span>
                            ))}
                        </div>
                        <div className="text-left">
                            <p className="text-white font-extrabold text-lg sm:text-xl leading-tight tracking-tight">
                                🤔 Want to know what this platform will do for you?
                            </p>
                            <p className="text-white/80 text-sm mt-0.5">
                                Discover it through story visuals & real interactions — step by step
                            </p>
                        </div>
                    </div>
                    <span className="flex-shrink-0 bg-white/15 border border-white/30 text-white text-sm font-semibold px-5 py-2 rounded-full flex items-center gap-2 backdrop-blur-sm group-hover:bg-white/25 transition-colors">
                        {isOpen ? 'Close Stories' : 'Explore Stories'}
                        <svg className={`w-4 h-4 transition-transform duration-300 ${isOpen?'rotate-180':''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/></svg>
                    </span>
                </div>
            </button>

            {/* ── Story Panel ── */}
            <div className={`transition-all duration-500 overflow-hidden ${isOpen ? 'max-h-[900px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                {/* Story Selector Tabs */}
                <div className="flex gap-2 mb-4 flex-wrap">
                    {ALL_STORIES.map((s, i) => (
                        <button key={s.id} onClick={() => setActiveStory(i)}
                            className={`flex-1 min-w-[120px] flex flex-col items-center gap-1 px-4 py-3 rounded-xl border-2 transition-all duration-200 font-semibold text-sm ${
                                activeStory === i
                                    ? `bg-gradient-to-br ${s.colorFrom} ${s.colorTo} text-white border-transparent shadow-lg scale-[1.02]`
                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                            }`}>
                            <span className="text-lg">{s.label.split(' ')[0]}</span>
                            <span className="leading-tight text-center">{s.label.slice(2)}</span>
                            {activeStory !== i && (
                                <span className="text-xs font-normal opacity-60 mt-0.5">{s.tagline}</span>
                            )}
                        </button>
                    ))}
                </div>

                {/* Active Story */}
                <StoryPanel
                    key={activeStory}
                    story={ALL_STORIES[activeStory]}
                    isActive={isOpen}
                    onClose={() => setIsOpen(false)}
                />
            </div>
        </div>
    );
};

export default function HospitalSearch() {
    const { data: session, status: sessionStatus, update } = useSession();
    const router = useRouter();
    const { updateHospCode } = useHospCode();

    const [nearbyHospitals, setNearbyHospitals] = useState([]);
    const [allHospitals, setAllHospitals] = useState([]);
    const [searchResults, setSearchResults] = useState([]);
    const [loading, setLoading] = useState(true);
    const [nearbyLoading, setNearbyLoading] = useState(false);
    const [selectingHospitalId, setSelectingHospitalId] = useState(null);
    const [stats, setStats] = useState(null);
    const [activeSearchType, setActiveSearchType] = useState(null);
    const [locationStatus, setLocationStatus] = useState('pending');

    // Autocomplete states
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [loadingSuggestions, setLoadingSuggestions] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);

    const searchInputRef = useRef(null);
    const suggestionsRef = useRef(null);
    const debounceTimer = useRef(null);

    const [searchFilters, setSearchFilters] = useState({
        searchTerm: '',
        pincode: '',
        city: '',
        radius: 10
    });

    const [userLocation, setUserLocation] = useState(null);

    useEffect(() => {
        fetchStats();
        initializeData();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                suggestionsRef.current &&
                !suggestionsRef.current.contains(event.target) &&
                searchInputRef.current &&
                !searchInputRef.current.contains(event.target)
            ) {
                setShowSuggestions(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const initializeData = () => {
        setLoading(true);
        fetchAllHospitals().finally(() => setLoading(false));

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const location = {
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude
                    };
                    setUserLocation(location);
                    setLocationStatus('granted');
                    await fetchNearbyHospitals(location);
                },
                () => {
                    setLocationStatus('denied');
                }
            );
        } else {
            setLocationStatus('denied');
        }
    };

    const fetchStats = async () => {
        try {
            const response = await fetch('/api/hospitals/stats');
            const result = await response.json();
            if (result.success) {
                setStats(result.data);
            }
        } catch (error) {
            console.error('Error fetching stats:', error);
        }
    };

    const fetchAllHospitals = async () => {
        try {
            const response = await fetch('/api/hospitals/all?limit=50');
            const result = await response.json();
            if (result.success) {
                setAllHospitals(result.data);
            }
        } catch (error) {
            console.error('Error fetching all hospitals:', error);
        }
    };

    const fetchNearbyHospitals = async (location) => {
        setNearbyLoading(true);
        try {
            const response = await fetch(
                `/api/hospitals/nearby?latitude=${location.latitude}&longitude=${location.longitude}&radius=${searchFilters.radius}&limit=20`
            );
            const result = await response.json();
            if (result.success) {
                setNearbyHospitals(result.data);
            }
        } catch (error) {
            console.error('Error fetching nearby hospitals:', error);
        } finally {
            setNearbyLoading(false);
        }
    };

    const handleSelectHospital = async (hospital) => {
        if (sessionStatus === 'loading') {
            toast.info('Please wait, checking session...');
            return;
        }

        try {
            setSelectingHospitalId(hospital._id || hospital.HospCode);
            toast.info(`Selecting ${hospital.Hospitalname}...`);

            if (session?.user) {
                const response = await fetch('/api/auth/set-hospital', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ hospCode: hospital.HospCode }),
                });
                const result = await response.json();

                if (response.ok && result.success) {
                    // ✅ Update hook state + localStorage + JWT in one call → Navbar re-renders instantly
                    await updateHospCode(hospital.HospCode, hospital.Hospitalname);
                    toast.success(`Hospital selected!`);
                    router.push('/');
                } else {
                    toast.error(result.error || 'Failed');
                    setSelectingHospitalId(null);
                }
            } else {
                // Guest: still update hook so Navbar reacts
                await updateHospCode(hospital.HospCode, hospital.Hospitalname);
                toast.success(`Hospital selected!`);
                router.push('/Register');
            }
        } catch (error) {
            console.error('Error:', error);
            toast.error('Failed to select hospital');
            setSelectingHospitalId(null);
        }
    };

    const fetchSuggestions = useCallback(async (query) => {
        if (!query || query.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }
        setLoadingSuggestions(true);
        try {
            const response = await fetch(`/api/hospitals/search?q=${encodeURIComponent(query)}&limit=8`);
            const result = await response.json();
            if (result.success) {
                setSuggestions(result.data);
                setShowSuggestions(true);
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
        } finally {
            setLoadingSuggestions(false);
        }
    }, []);

    const handleSearchInputChange = (e) => {
        const value = e.target.value;
        setSearchFilters(prev => ({ ...prev, searchTerm: value }));
        setSelectedIndex(-1);
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => fetchSuggestions(value), 300);
    };

    const handleSuggestionClick = (hospital) => {
        setSearchFilters(prev => ({ ...prev, searchTerm: hospital.Hospitalname }));
        setShowSuggestions(false);
        setSuggestions([]);
        setSearchResults([hospital]);
        setActiveSearchType('search');
        toast.success(`Found: ${hospital.Hospitalname}`);
    };

    const handleKeyDown = (e) => {
        if (!showSuggestions || suggestions.length === 0) return;
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev => prev < suggestions.length - 1 ? prev + 1 : prev);
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
                break;
            case 'Enter':
                e.preventDefault();
                if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
                    handleSuggestionClick(suggestions[selectedIndex]);
                } else {
                    searchByName();
                }
                break;
            case 'Escape':
                setShowSuggestions(false);
                break;
        }
    };

    const retryLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported");
            return;
        }
        setNearbyLoading(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const location = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                };
                setUserLocation(location);
                setLocationStatus('granted');
                toast.success("Location captured!");
                await fetchNearbyHospitals(location);
            },
            (error) => {
                toast.error("Location access denied");
                setNearbyLoading(false);
            }
        );
    };

    const searchByName = async () => {
        if (!searchFilters.searchTerm || searchFilters.searchTerm.length < 2) {
            toast.error("Please enter at least 2 characters");
            return;
        }
        setLoading(true);
        setShowSuggestions(false);
        try {
            const response = await fetch(`/api/hospitals/search?q=${encodeURIComponent(searchFilters.searchTerm)}&limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('search');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const searchByPincode = async () => {
        if (!searchFilters.pincode) {
            toast.error("Please enter a pincode");
            return;
        }
        setLoading(true);
        try {
            const response = await fetch(`/api/hospitals/pincode/${searchFilters.pincode}?limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('pincode');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const searchByCity = async () => {
        if (!searchFilters.city) {
            toast.error("Please enter a city name");
            return;
        }
        setLoading(true);
        try {
            const response = await fetch(`/api/hospitals/city/${encodeURIComponent(searchFilters.city)}?limit=20`);
            const result = await response.json();
            if (result.success) {
                setSearchResults(result.data);
                setActiveSearchType('city');
                toast.success(`Found ${result.count} hospitals`);
            }
        } catch (error) {
            toast.error('Failed to search hospitals');
        } finally {
            setLoading(false);
        }
    };

    const clearSearch = () => {
        setSearchResults([]);
        setActiveSearchType(null);
        setSearchFilters({ searchTerm: '', pincode: '', city: '', radius: 10 });
    };

    // Hospital Card Component - Clean Mayo Clinic inspired design
    const HospitalCard = ({ hospital, showDistance = false }) => (
        <div className="group bg-white rounded-lg border border-gray-100 hover:border-green-200 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="p-5">
                <div className="flex gap-4">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                        {hospital.logo?.url ? (
                            <img
                                src={hospital.logo.url}
                                alt={hospital.Hospitalname}
                                className="w-16 h-16 rounded-lg object-cover border border-gray-100"
                            />
                        ) : (
                            <div className="w-16 h-16 rounded-lg bg-gradient-to-br from-green-50 to-amber-50 flex items-center justify-center border border-green-100">
                                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                </svg>
                            </div>
                        )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-gray-900 group-hover:text-green-700 transition-colors line-clamp-1 text-lg">
                                {hospital.Hospitalname}
                            </h3>
                            {showDistance && hospital.distance && (
                                <span className="flex-shrink-0 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full text-xs font-medium border border-amber-100">
                                    {hospital.distance.toFixed(1)} km
                                </span>
                            )}
                        </div>

                        <div className="flex items-center gap-2 mt-1.5 mb-2">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${hospital.HospType === 'Government'
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : hospital.HospType === 'Private'
                                    ? 'bg-purple-50 text-purple-700 border border-purple-100'
                                    : 'bg-orange-50 text-orange-700 border border-orange-100'
                                }`}>
                                {hospital.HospType}
                            </span>
                            {hospital.HospCode && (
                                <span className="text-xs text-gray-400 font-mono">
                                    #{hospital.HospCode}
                                </span>
                            )}
                        </div>

                        <p className="text-sm text-gray-500 line-clamp-1 mb-3">
                            {hospital.localaddress}, {hospital.city}, {hospital.state} - {hospital.pinCode}
                        </p>

                        {/* Action Row */}
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => handleSelectHospital(hospital)}
                                disabled={selectingHospitalId === (hospital._id || hospital.HospCode) || sessionStatus === 'loading'}
                                className="inline-flex items-center justify-center min-w-[90px] gap-1.5 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-70"
                            >
                                {selectingHospitalId === (hospital._id || hospital.HospCode) ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        Selecting...
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        Select
                                    </>
                                )}
                            </button>

                            {hospital.location?.coordinates && (
                                <a
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.location.coordinates[1]},${hospital.location.coordinates[0]}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-green-300 hover:bg-green-50 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    Directions
                                </a>
                            )}

                            {hospital.phone && (
                                <a
                                    href={`tel:${hospital.phone}`}
                                    className="inline-flex items-center gap-1.5 bg-white border border-gray-200 hover:border-green-300 hover:bg-green-50 text-gray-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                    Call
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen" style={{ backgroundColor: '#FAFDF7' }}>
            <ToastContainer position="top-center" autoClose={2500} />

            {/* Hero Search Section - Clean, Minimalist */}
            <div className="bg-white border-b border-gray-100">
                <div className="max-w-6xl mx-auto px-4 py-8">
                    {/* Stats Row */}
                    {stats && (
                        <div className="flex flex-wrap items-center justify-center gap-6 mb-8">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.total || 0}</strong> Hospitals
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.government || 0}</strong> Government
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.private || 0}</strong> Private
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                                <span className="text-sm text-gray-600">
                                    <strong className="text-gray-900">{stats.overview?.trust || 0}</strong> Trust
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Interactive Guide Section */}
                    <InteractiveStoryGuide sessionStatus={sessionStatus} />

                    {/* Main Search Bar - Large, Centered */}
                    <div className="max-w-3xl mx-auto mb-6">
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchFilters.searchTerm}
                                onChange={handleSearchInputChange}
                                onKeyDown={handleKeyDown}
                                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                                className="w-full pl-12 pr-32 py-4 bg-white border border-gray-200 rounded-xl text-lg placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 shadow-sm"
                                placeholder="Search hospitals by name..."
                                autoComplete="off"
                            />
                            <button
                                onClick={searchByName}
                                className="absolute right-2 top-1/2 -translate-y-1/2 bg-green-600 hover:bg-green-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors"
                            >
                                Search
                            </button>

                            {/* Autocomplete Dropdown */}
                            {showSuggestions && suggestions.length > 0 && (
                                <div
                                    ref={suggestionsRef}
                                    className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
                                >
                                    <div className="max-h-80 overflow-y-auto">
                                        {suggestions.map((hospital, index) => (
                                            <div
                                                key={hospital._id}
                                                onClick={() => handleSuggestionClick(hospital)}
                                                className={`px-4 py-3 cursor-pointer border-b border-gray-50 last:border-b-0 ${index === selectedIndex ? 'bg-green-50' : 'hover:bg-gray-50'
                                                    }`}
                                            >
                                                <p className="font-medium text-gray-900">{hospital.Hospitalname}</p>
                                                <p className="text-sm text-gray-500">{hospital.city}, {hospital.state}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Secondary Search Options */}
                    <div className="max-w-3xl mx-auto">
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            <span className="text-sm text-gray-500">Or search by:</span>

                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={searchFilters.pincode}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, pincode: e.target.value }))}
                                    className="w-32 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                                    placeholder="Pincode"
                                    onKeyPress={(e) => e.key === 'Enter' && searchByPincode()}
                                />
                                <button
                                    onClick={searchByPincode}
                                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-200 transition-colors"
                                >
                                    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={searchFilters.city}
                                    onChange={(e) => setSearchFilters(prev => ({ ...prev, city: e.target.value }))}
                                    className="w-32 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
                                    placeholder="City"
                                    onKeyPress={(e) => e.key === 'Enter' && searchByCity()}
                                />
                                <button
                                    onClick={searchByCity}
                                    className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-green-50 hover:border-green-200 transition-colors"
                                >
                                    <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Active Search Banner */}
                    {activeSearchType && searchResults.length > 0 && (
                        <div className="max-w-3xl mx-auto mt-4">
                            <div className="flex items-center justify-between bg-green-50 border border-green-100 rounded-lg px-4 py-2.5">
                                <span className="text-sm text-green-800">
                                    Found <strong>{searchResults.length}</strong> hospitals matching your search
                                </span>
                                <button
                                    onClick={clearSearch}
                                    className="text-sm text-green-700 hover:text-green-800 font-medium flex items-center gap-1"
                                >
                                    Clear
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-6xl mx-auto px-4 pb-12">
                {/* Loading State */}
                {loading && allHospitals.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-20">
                        <div className="w-12 h-12 border-4 border-green-100 border-t-green-600 rounded-full animate-spin mb-4"></div>
                        <p className="text-gray-500">Loading hospitals...</p>
                    </div>
                )}

                {/* Search Results */}
                {activeSearchType && searchResults.length > 0 && (
                    <section className="mb-10">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search Results
                        </h2>
                        <div className="grid gap-4 lg:grid-cols-2">
                            {searchResults.map((hospital) => (
                                <HospitalCard key={hospital._id} hospital={hospital} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Nearby Hospitals Section */}
                {!activeSearchType && (
                    <section className="mb-10">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                                </svg>
                                Hospitals Near You
                            </h2>
                         <h2 className="flex items-center gap-2">
    <a 
        href="https://www.register.time-matters.app/editHospital"
        target="_blank"
        rel="noopener noreferrer"
        className="group relative bg-gradient-to-r from-emerald-400/20 via-green-400/20 to-emerald-400/20 backdrop-blur-sm border border-emerald-300/50 hover:border-emerald-400/80 text-emerald-800 px-5 py-2.5 rounded-lg font-semibold text-sm shadow-lg hover:shadow-emerald-200/50 hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-2 bg-white/70"
    >
        <svg className="w-4 h-4 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z"/>
        </svg>
        Open Your Own Hospital
    </a>
</h2>

                            {locationStatus === 'granted' && (
                                <span className="text-xs bg-green-50 text-green-700 px-2.5 py-1 rounded-full border border-green-100">
                                    📍 Location enabled
                                </span>
                            )}
                        </div>

                        {locationStatus === 'pending' && (
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-6 text-center">
                                <div className="w-10 h-10 border-4 border-amber-200 border-t-amber-500 rounded-full animate-spin mx-auto mb-3"></div>
                                <p className="text-amber-800 font-medium">Requesting location access...</p>
                                <p className="text-sm text-amber-600 mt-1">This helps us find hospitals near you</p>
                            </div>
                        )}

                        {locationStatus === 'denied' && (
                            <div className="bg-white border border-gray-200 rounded-lg p-6">
                                <div className="flex flex-col sm:flex-row items-center gap-4">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                                        <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        </svg>
                                    </div>
                                    <div className="text-center sm:text-left flex-1">
                                        <p className="font-medium text-gray-900">Enable location for better results</p>
                                        <p className="text-sm text-gray-500">We'll show hospitals closest to you first</p>
                                    </div>
                                    <button
                                        onClick={retryLocation}
                                        disabled={nearbyLoading}
                                        className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {nearbyLoading ? (
                                            <>
                                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                Getting location...
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                                                </svg>
                                                Enable Location
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {locationStatus === 'granted' && nearbyLoading && (
                            <div className="flex items-center justify-center py-8">
                                <div className="w-8 h-8 border-4 border-green-100 border-t-green-600 rounded-full animate-spin mr-3"></div>
                                <span className="text-gray-500">Finding nearby hospitals...</span>
                            </div>
                        )}

                        {locationStatus === 'granted' && !nearbyLoading && nearbyHospitals.length === 0 && (
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-6 text-center">
                                <p className="text-amber-800 font-medium">No hospitals found within 10km</p>
                                <p className="text-sm text-amber-600 mt-1">Try searching by city or pincode instead</p>
                            </div>
                        )}

                        {locationStatus === 'granted' && nearbyHospitals.length > 0 && (
                            <div className="grid gap-4 lg:grid-cols-2">
                                {nearbyHospitals.map((hospital) => (
                                    <HospitalCard key={hospital._id} hospital={hospital} showDistance={true} />
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* All Hospitals Section */}
                {!activeSearchType && allHospitals.length > 0 && (
                    <section>
                        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                            </svg>
                            All Hospitals
                            <span className="text-sm font-normal text-gray-400">({allHospitals.length})</span>
                        </h2>
                        <div className="grid gap-4 lg:grid-cols-2">
                            {allHospitals.map((hospital) => (
                                <HospitalCard key={hospital._id} hospital={hospital} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Empty State */}
                {!loading && allHospitals.length === 0 && searchResults.length === 0 && (
                    <div className="text-center py-20">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">No Hospitals Found</h3>
                        <p className="text-gray-500">Try adjusting your search criteria</p>
                    </div>
                )}
            </main>

            {/* Mobile Register Button */}
            <div className="sm:hidden fixed bottom-4 left-4 right-4 z-40">
                <Link
                    href="https://www.register.time-matters.app"
                    className="flex items-center justify-center gap-2 w-full bg-amber-500 hover:bg-amber-600 text-white py-3 rounded-xl font-medium shadow-lg transition-colors"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Register Your Hospital
                </Link>
            </div>
        </div>
    );
}
