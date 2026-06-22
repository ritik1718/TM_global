'use client'
import React, { useState, useEffect } from 'react';
import { useSession } from "next-auth/react";
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { Calendar, Printer, Search, Plus, X, Save, Send, Eye, Download, AlertCircle } from 'lucide-react';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { pdf } from '@react-pdf/renderer';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

// --- Age Calculation Helper Function ---
const calculateAge = (dob) => {
    if (!dob) return 'N/A';
    try {
        const birthDate = new Date(dob);
        const today = new Date();
        if (isNaN(birthDate.getTime())) {
            return 'N/A';
        }
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDifference = today.getMonth() - birthDate.getMonth();
        if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age >= 0 ? `${age} years` : 'N/A';
    } catch (error) {
        console.error("Could not calculate age from DOB:", dob, error);
        return 'N/A';
    }
};

// --- STYLES FOR THE PDF DOCUMENT ---
const styles = StyleSheet.create({
    page: { padding: 20, fontFamily: 'Helvetica', backgroundColor: '#ffffff' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, backgroundColor: '#2563eb', padding: 15, borderRadius: 8, color: 'white' },
    hospitalInfo: { flex: 1 },
    hospitalName: { fontSize: 18, fontWeight: 'bold', color: 'white', marginBottom: 3 },
    hospitalAddress: { fontSize: 10, color: '#e2e8f0', lineHeight: 1.3 },
    headerRight: { alignItems: 'flex-end' },
    dateText: { fontSize: 10, color: '#e2e8f0' },
    qrCodeContainer: { padding: 4, backgroundColor: 'white', borderRadius: 4, marginRight: 15 },
    qrCodeImage: { width: 60, height: 60 },
    title: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginVertical: 15, color: '#1e40af', textTransform: 'uppercase', letterSpacing: 1 },
    patientSection: { marginBottom: 20, backgroundColor: '#f8fafc', borderRadius: 8, padding: 15, borderLeft: '4pt solid #10b981' },
    sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#065f46', marginBottom: 10, textTransform: 'uppercase' },
    patientInfoGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    infoItem: { width: '50%', marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
    label: { fontSize: 11, fontWeight: 'bold', color: '#374151', width: 80 },
    value: { fontSize: 11, color: '#1f2937', flex: 1 },
    medicationSection: { marginBottom: 20 },
    medicationTitle: { fontSize: 14, fontWeight: 'bold', color: '#dc2626', marginBottom: 10, backgroundColor: '#fef2f2', padding: 8, borderRadius: 4, textTransform: 'uppercase', textAlign: 'center' },
    table: { display: 'table', width: 'auto', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#d1d5db', marginBottom: 15 },
    tableHeader: { flexDirection: 'row', backgroundColor: '#3b82f6' },
    tableHeaderCell: { flex: 1, padding: 10, fontSize: 11, fontWeight: 'bold', color: 'white', textAlign: 'center', borderRightWidth: 1, borderRightColor: '#2563eb' },
    tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
    tableRowAlt: { backgroundColor: '#f9fafb' },
    tableCell: { flex: 1, padding: 10, fontSize: 10, color: '#374151', borderRightWidth: 1, borderRightColor: '#e5e7eb', textAlign: 'center' },
    noMedications: { textAlign: 'center', padding: 20, fontSize: 12, color: '#6b7280', fontStyle: 'italic', backgroundColor: '#f3f4f6', borderRadius: 8 },
    notesSection: { marginTop: 15, padding: 15, backgroundColor: '#fffbeb', borderRadius: 8, borderLeft: '4pt solid #f59e0b' },
    notesTitle: { fontSize: 12, fontWeight: 'bold', color: '#92400e', marginBottom: 8, textTransform: 'uppercase' },
    notesText: { fontSize: 11, color: '#78350f', lineHeight: 1.4 },
    signatureSection: { marginTop: 30, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    signatureBox: { width: 200, alignItems: 'center' },
    signatureImage: { width: 120, height: 40, marginBottom: 5 },
    doctorName: { fontSize: 12, fontWeight: 'bold', color: '#1e40af', marginTop: 5 },
    signatureLabel: { fontSize: 10, color: '#6b7280' },
    validityBox: { backgroundColor: '#fef3c7', padding: 10, borderRadius: 6, alignItems: 'center', borderWidth: 1, borderColor: '#f59e0b' },
    validityText: { fontSize: 10, fontWeight: 'bold', color: '#92400e' },
    footer: { position: 'absolute', bottom: 20, left: 20, right: 20, textAlign: 'center', fontSize: 9, color: '#6b7280', borderTopWidth: 1, borderTopColor: '#e5e7eb', paddingTop: 10, backgroundColor: '#f9fafb', padding: 10, borderRadius: 4 },
});

// --- PDF Component (UPDATED) ---
const PrescriptionPDF = ({ prescription, hospital, doctor, qrCodeImage }) => {
    const hospitalAddress = [hospital?.localaddress, hospital?.city, hospital?.state].filter(Boolean).join(', ');
    const footerText = `© ${new Date().getFullYear()} ${hospital?.Hospitalname || 'Hospital Name'} | This is a computer generated document.`;
    const signatureUrl = doctor?.data?.signature;

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.header}>
                    <View style={styles.hospitalInfo}>
                        <Text style={styles.hospitalName}>{hospital?.Hospitalname || 'Hospital Name'}</Text>
                        <Text style={styles.hospitalAddress}>{hospitalAddress}</Text>
                    </View>
                    {qrCodeImage && (
                        <View style={styles.qrCodeContainer}>
                            <Image style={styles.qrCodeImage} src={qrCodeImage} />
                        </View>
                    )}
                    <View style={styles.headerRight}>
                        <Text style={styles.dateText}>Date: {prescription.date || new Date().toLocaleDateString()}</Text>
                    </View>
                </View>

                <Text style={styles.title}>Medical Prescription</Text>

                <View style={styles.patientSection}>
                    <Text style={styles.sectionTitle}>Patient Information</Text>
                    <View style={styles.patientInfoGrid}>
                        <View style={styles.infoItem}><Text style={styles.label}>Name:</Text><Text style={styles.value}>{prescription.name || 'N/A'}</Text></View>
                        <View style={styles.infoItem}><Text style={styles.label}>Age:</Text><Text style={styles.value}>{prescription.age || 'N/A'}</Text></View>
                        <View style={styles.infoItem}><Text style={styles.label}>Gender:</Text><Text style={styles.value}>{prescription.gender || 'N/A'}</Text></View>
                    </View>
                </View>

                <View style={styles.medicationSection}>
                    <Text style={styles.medicationTitle}>Prescribed Medications</Text>
                    {(prescription.medications && prescription.medications.length > 0) ? (
                        <View style={styles.table}>
                            <View style={styles.tableHeader}>
                                <Text style={styles.tableHeaderCell}>Medication</Text>
                                <Text style={styles.tableHeaderCell}>Dosage</Text>
                                <Text style={styles.tableHeaderCell}>Frequency</Text>
                                <Text style={styles.tableHeaderCell}>Duration</Text>
                                <Text style={styles.tableHeaderCell}>Instructions</Text>
                            </View>
                            {prescription.medications.map((med, index) => (
                                <View key={index} style={[styles.tableRow, index % 2 === 1 && styles.tableRowAlt]}>
                                    <Text style={styles.tableCell}>{med.name || 'N/A'}</Text>
                                    <Text style={styles.tableCell}>{med.selectedDosage || 'N/A'}</Text>
                                    <Text style={styles.tableCell}>{med.frequency || 'N/A'}</Text>
                                    <Text style={styles.tableCell}>{med.duration || 'N/A'}</Text>
                                    <Text style={styles.tableCell}>{med.instructions || 'N/A'}</Text>
                                </View>
                            ))}
                        </View>
                    ) : (<Text style={styles.noMedications}>No medications prescribed.</Text>)}
                </View>

                {prescription.additionalNotes && (
                    <View style={styles.notesSection}>
                        <Text style={styles.notesTitle}>Additional Notes</Text>
                        <Text style={styles.notesText}>{prescription.additionalNotes}</Text>
                    </View>
                )}

                <View style={styles.signatureSection}>
                    <View style={styles.signatureBox}>
                        {signatureUrl ? (
                            <Image style={styles.signatureImage} src={signatureUrl} />
                        ) : (
                            <View style={{ height: 45, borderBottomWidth: 2, borderBottomColor: '#374151', width: 180, marginBottom: 5 }} />
                        )}
                        <Text style={styles.doctorName}>Dr. {prescription.doctorName || 'N/A'}</Text>
                        <Text style={styles.signatureLabel}>Doctor Signature</Text>
                    </View>
                    <View style={styles.validityBox}>
                        <Text style={styles.validityText}>Valid for 30 days{'\n'}from issue date</Text>
                    </View>
                </View>

                <Text style={styles.footer}>{footerText}</Text>
            </Page>
        </Document>
    );
};

// --- UI COMPONENTS ---
const PdfPreviewModal = ({ onClose, onDownload, onView, currentPrescription }) => (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl p-6 max-w-2xl w-full">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-gray-800">Prescription Issued</h3>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-800 transition-colors"><X size={24} /></button>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-md p-4 mb-5 text-center">
                <p className="text-green-800 font-medium">The prescription has been generated and saved.</p>
            </div>
            <div className="mb-6 bg-gray-50 p-4 rounded-md text-sm">
                <p className="text-gray-700 mb-2"><span className="font-medium">Prescription ID:</span> {currentPrescription?.id}</p>
                <p className="text-gray-700"><span className="font-medium">Patient:</span> {currentPrescription?.name}</p>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-end gap-3">
                <button onClick={onView} className="w-full sm:w-auto px-4 py-2 border border-gray-300 text-gray-700 rounded-md flex items-center justify-center hover:bg-gray-100 transition-colors"><Eye size={18} className="mr-2" /> View PDF</button>
                <button onClick={onDownload} className="w-full sm:w-auto px-4 py-2 bg-green-600 text-white rounded-md flex items-center justify-center hover:bg-green-700 transition-colors"><Download size={18} className="mr-2" /> Download</button>
            </div>
        </div>
    </div>
);

const DebugPdfPreviewModal = ({ pdfUrl, onClose, isGenerating }) => (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2 sm:p-4">
        <div className="bg-white rounded-lg shadow-xl p-2 sm:p-4 max-w-4xl w-full h-[90vh] sm:h-5/6 flex flex-col">
            <div className="flex justify-between items-center mb-3 pb-3 border-b"><h3 className="text-lg sm:text-xl font-semibold text-gray-800">PDF Preview</h3><button onClick={onClose} className="text-gray-500 hover:text-gray-800 transition-colors"><X size={24} /></button></div>
            <div className="flex-grow bg-gray-200">{isGenerating ? <div className="flex items-center justify-center h-full"><Loader variant="inline" message="Generating Preview..." /></div> : pdfUrl ? <iframe src={pdfUrl} title="PDF Preview" className="w-full h-full border-0"/> : <div className="flex items-center justify-center h-full text-red-600 p-4 text-center">Could not generate PDF preview.</div>}</div>
        </div>
    </div>
);

const ErrorDisplay = ({ message }) => (<div className="p-3 my-2 text-center text-red-700 bg-red-100 rounded-md flex items-center justify-center"><AlertCircle size={18} className="mr-2" /><span>{message}</span></div>);

// --- MAIN PAGE COMPONENT ---
export default function PrescriptionSystem({ params }) {
    const { data: session, status } = useSession();
    const { hospCode, isLoading: hospCodeLoading } = useHospCode();
    const router = useRouter();
    const [authLoading, setAuthLoading] = useState(true);
    const [error, setError] = useState(null);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [hospital, setHospital] = useState(null);
    const [doctor, setDoctor] = useState(null);
    const [patientData, setPatientData] = useState(null);
    const [medications, setMedications] = useState([]);
    const [issuedPrescriptions, setIssuedPrescriptions] = useState([]);
    const [patientEmail, setPatientEmail] = useState('');

    // Extract patientEmail from params
    useEffect(() => {
        if (params?.patientEmail) {
            setPatientEmail(decodeURIComponent(params.patientEmail));
        }
    }, [params]);

    useEffect(() => {
        if (status === 'loading') return;
        const isAuthorized = session?.user?.role === 'admin' || session?.user?.role === 'doctor';
        if (!isAuthorized) {
            router.push('/');
        } else {
            setAuthLoading(false);
        }
    }, [session, status, router]);

    // Hospital selection check
    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') {
            router.push('/hospitals');
        }
    }, [hospCode, hospCodeLoading, status, router]);

    useEffect(() => {
        const fetchAllData = async () => {
            if (status === 'authenticated' && !authLoading && hospCode && patientEmail) {
                setLoadingMessage('Loading essential data...');
                setError(null);
                try {
                    const [hospitalRes, doctorRes, patientRes, medsRes] = await Promise.all([
                        fetch(`/api/get-hospital/${hospCode}`),
                        fetch(`/api/get-single-dr/${hospCode}/${session.user.email}`),
                        fetch(`/api/${hospCode}/${patientEmail}`),
                        fetch(`/api/get-prescription/${hospCode}`)
                    ]);

                    if (!hospitalRes.ok) throw new Error('Failed to fetch hospital data');
                    setHospital(await hospitalRes.json());

                    if (doctorRes.ok) setDoctor(await doctorRes.json());

                    if (patientRes.ok) {
                        const patientJson = await patientRes.json();
                        if (patientJson && patientJson.customer) {
                            setPatientData(patientJson.customer);
                        } else {
                           throw new Error('Patient not found or API response is invalid.');
                        }
                    } else {
                           throw new Error(`Failed to fetch patient data: ${patientRes.statusText}`);
                    }
                    
                    if (medsRes.ok) { 
                        const medsJson = await medsRes.json(); 
                        const formattedMeds = Object.values(medsJson[0] || {}).filter(v => typeof v === 'string' && v.trim()).map((name, i) => ({ id: `med-${i}`, name: name.trim(), form: 'Tablet', dosages: ['250mg', '500mg'] })); 
                        setMedications(formattedMeds); 
                    }

                } catch (err) {
                    setError(err.message || 'An unexpected error occurred.');
                } finally {
                    setLoadingMessage('');
                }
            }
        };
        fetchAllData();
    }, [status, session, patientEmail, authLoading, hospCode]);

    if (status === "loading" || authLoading || hospCodeLoading) {
        return <Loader variant="fullpage" message="Loading..." submessage="Please wait" />;
    }

    if (!hospCode) {
        return null; // Will redirect via useEffect
    }

    if (loadingMessage) {
        return <Loader variant="fullpage" message={loadingMessage} submessage="" />;
    }

    if (status === "unauthenticated") {
        return <div className="flex items-center justify-center h-screen bg-gray-100"><div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center"><h2 className="text-2xl font-bold mb-4">Authentication Required</h2><p className="text-gray-600 mb-6">Please sign in to continue.</p><button className="bg-[#019863] text-white px-6 py-2 rounded-md">Sign In</button></div></div>;
    }

    return (
        <div className="flex flex-col min-h-screen bg-gray-50">
            <main className="flex-grow container mx-auto px-0 sm:px-4 py-0 sm:py-8 max-w-5xl">
                {error && <div className="px-4 mt-4"><ErrorDisplay message={error} /></div>}
                <div className="bg-white sm:rounded-2xl shadow-sm sm:border border-gray-100 overflow-hidden min-h-screen sm:min-h-0">
                    <div className="p-4 md:p-6 bg-gray-50/30">
                        <h1 className="text-xl font-bold text-gray-800 mb-6 px-1">New Prescription</h1>
                        <NewPrescriptionTab patientData={patientData} doctor={doctor} hospital={hospital} allMedications={medications} setIssuedPrescriptions={setIssuedPrescriptions} patientEmail={patientEmail} hospCode={hospCode} />
                    </div>
                </div>
            </main>
        </div>
    );
}

// --- TAB COMPONENTS ---
function NewPrescriptionTab({ patientData, doctor, hospital, allMedications, setIssuedPrescriptions, patientEmail, hospCode }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedMeds, setSelectedMeds] = useState([]);
    const [additionalNotes, setAdditionalNotes] = useState('');
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [showPdfModal, setShowPdfModal] = useState(false);
    const [currentPrescription, setCurrentPrescription] = useState(null);
    const [formError, setFormError] = useState('');
    const [showDebugModal, setShowDebugModal] = useState(false);
    const [previewPdfUrl, setPreviewPdfUrl] = useState(null);
    const [isPreviewing, setIsPreviewing] = useState(false);

    const generateQRCodeDataURL = async (text) => {
        if (!text) {
            console.error("No text provided for QR code generation.");
            return null;
        }
        try {
            const opts = { errorCorrectionLevel: 'H', type: 'image/png', width: 80, margin: 1 };
            return await QRCode.toDataURL(text, opts);
        } catch (err) {
            console.error("Failed to generate QR code", err);
            return null;
        }
    };

    const addMedication = (med) => { if (selectedMeds.some(m => m.id === med.id)) return; const newMed = { ...med, selectedDosage: med.dosages[0], frequency: '1-0-1', duration: '7 days', instructions: 'Take after meals' }; setSelectedMeds(prev => [...prev, newMed]); setSearchTerm(''); };
    const updateSelectedMed = (id, field, value) => setSelectedMeds(p => p.map(m => m.id === id ? { ...m, [field]: value } : m));
    const removeMed = (id) => setSelectedMeds(prev => prev.filter(med => med.id !== id));
    const filteredMeds = searchTerm.trim() === '' ? [] : allMedications.filter(med => med.name?.toLowerCase().includes(searchTerm.toLowerCase()));

    const generateAndUploadPdf = async () => {
        setFormError('');
        if (!hospital || selectedMeds.length === 0 || !patientData?._id) {
            setFormError("Hospital data, patient ID, and at least one medication are required."); return;
        }
        setGeneratingPdf(true);
        try {
            const calculatedAge = calculateAge(patientData?.dob);
            const prescriptionData = { 
                id: 'RX-' + Math.floor(10000 + Math.random() * 90000), 
                date: new Date().toLocaleDateString(), 
                name: patientData?.name, 
                age: calculatedAge, 
                gender: patientData?.gender, 
                doctorName: doctor?.data?.name, 
                medications: selectedMeds, 
                additionalNotes, 
                status: "Issued" 
            };
            
            const qrCodeImage = await generateQRCodeDataURL(patientData._id);
            if (!qrCodeImage) throw new Error("Failed to generate patient QR code.");
            
            const pdfBlob = await pdf(<PrescriptionPDF prescription={prescriptionData} hospital={hospital} doctor={doctor} qrCodeImage={qrCodeImage} />).toBlob();
            
            const formData = new FormData();
            formData.append('file', pdfBlob, `prescription-${prescriptionData.id}.pdf`);
            formData.append('upload_preset', 'prescriptions'); 
            formData.append('folder', 'pdf');

            const cloudinaryResponse = await fetch(`https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/raw/upload`, { method: 'POST', body: formData });
            if (!cloudinaryResponse.ok) {
                const err = await cloudinaryResponse.json();
                throw new Error(`Cloudinary upload failed: ${err.error.message}`);
            }
            const cloudinaryData = await cloudinaryResponse.json();
            const pdfUrlFromCloudinary = cloudinaryData.secure_url;

            const backendPayload = { "Prescription": [selectedMeds.map(m => ({ "medicine": m.name, "dose": m.selectedDosage, "frequency": m.frequency }))], "prescriptionPDF": [pdfUrlFromCloudinary] };
            const postResponse = await fetch(`/api/PostPrescription/${hospCode}/${patientEmail}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(backendPayload) });
            if (!postResponse.ok) throw new Error('Failed to save prescription metadata.');

            // --- SEND WHATSAPP MESSAGE (Non-blocking) ---
            try {
                if (patientData?.phone) {
                    const origin = window.location.origin;
                    const patientProfileUrl = `${origin}/hospitals/patientprofile-redirect/${hospCode}`;
                    
                    fetch('/api/send-whatsapp-prescription', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            to: patientData.phone,
                            hospitalName: hospital?.Hospitalname || 'Hospital',
                            date: prescriptionData.date,
                            time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
                            prescriptionUrl: pdfUrlFromCloudinary,
                            patientProfileUrl: patientProfileUrl
                        })
                    }).catch(err => console.error("WhatsApp async fetch error:", err));
                }
            } catch (twilioErr) {
                console.error("Failed to trigger WhatsApp message:", twilioErr);
            }
            // ---------------------------------------------

            prescriptionData.pdfUrl = pdfUrlFromCloudinary;
            setIssuedPrescriptions(prev => [prescriptionData, ...prev]);
            setCurrentPrescription(prescriptionData);
            setShowPdfModal(true);
            setSelectedMeds([]);
            setAdditionalNotes('');
        } catch (error) {
            console.error("Error issuing prescription:", error);
            setFormError(error.message || "An unexpected error occurred.");
        } finally {
            setGeneratingPdf(false);
        }
    };
    
    const handlePreviewPdf = async () => {
        if (!hospital || selectedMeds.length === 0 || !patientData?._id) {
            setFormError("Please add at least one medication to preview.");
            return;
        }
        setIsPreviewing(true);
        setShowDebugModal(true);
        try {
            const calculatedAge = calculateAge(patientData?.dob);
            const prescriptionData = { 
                id: 'PREVIEW', 
                date: new Date().toLocaleDateString(), 
                name: patientData?.name,
                age: calculatedAge, 
                gender: patientData?.gender, 
                doctorName: doctor?.data?.name, 
                medications: selectedMeds, 
                additionalNotes 
            };
            
            const qrCodeImage = await generateQRCodeDataURL(patientData._id);
            
            const pdfBlob = await pdf(<PrescriptionPDF prescription={prescriptionData} hospital={hospital} doctor={doctor} qrCodeImage={qrCodeImage} />).toBlob();
            const url = URL.createObjectURL(pdfBlob);
            setPreviewPdfUrl(url);
        } catch (error) {
            console.error("PDF Preview Error:", error);
            setPreviewPdfUrl(null);
        } finally {
            setIsPreviewing(false);
        }
    };
    
    const handleClosePreview = () => {
        if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl);
        setShowDebugModal(false);
        setPreviewPdfUrl(null);
    };

    const handleAccessPdf = () => {
        const pdfUrl = currentPrescription?.pdfUrl;
        if (!pdfUrl) {
            alert("Error: PDF URL not found.");
            return;
        }
        const newWindow = window.open(pdfUrl, '_blank');
        if (!newWindow) alert("Could not open new tab. Please disable your pop-up blocker and try again.");
    };

    return (
        <div>
            {showPdfModal && <PdfPreviewModal currentPrescription={currentPrescription} onClose={() => setShowPdfModal(false)} onView={handleAccessPdf} onDownload={handleAccessPdf} />}
            {showDebugModal && <DebugPdfPreviewModal pdfUrl={previewPdfUrl} onClose={handleClosePreview} isGenerating={isPreviewing} />}
            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-xl mb-6 shadow-sm relative">
                <h2 className="text-sm font-bold uppercase tracking-wider mb-3 text-gray-500">Add Medication</h2>
                <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input type="text" placeholder="Search for medicines..." className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent transition-all outline-none text-sm font-medium text-gray-700" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                </div>
                {searchTerm && (
                    <div className="absolute z-20 left-4 right-4 sm:left-5 sm:right-5 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-gray-100">
                        {filteredMeds.length > 0 ? filteredMeds.map(med => (
                            <div key={med.id} onClick={() => addMedication(med)} className="p-4 hover:bg-emerald-50 flex justify-between items-center cursor-pointer transition-colors">
                                <div className="flex flex-col">
                                    <p className="font-bold text-gray-800">{med.name}</p>
                                    <p className="text-xs font-medium text-gray-500 mt-0.5">{med.form} • {med.dosages.join(', ')}</p>
                                </div>
                                <div className="bg-emerald-100 p-1.5 rounded-full text-[#019863]">
                                    <Plus size={18} />
                                </div>
                            </div>
                        )) : (
                            <div className="p-6 text-center text-gray-500 font-medium">No medications found.</div>
                        )}
                    </div>
                )}
            </div>
            <div className="space-y-4 mb-6">
                {selectedMeds.length > 0 ? selectedMeds.map(med => (
                    <div key={med.id} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm relative transition-all hover:shadow-md">
                        <button onClick={() => removeMed(med.id)} className="absolute top-3 right-3 text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-1.5 rounded-full transition-colors focus:outline-none">
                            <X size={16} />
                        </button>
                        
                        <div className="mb-4 pr-8">
                            <h3 className="font-bold text-gray-800 text-lg">{med.name}</h3>
                            <p className="text-[11px] font-bold text-[#019863] bg-emerald-50 border border-emerald-100 inline-block px-2.5 py-0.5 rounded-full mt-1.5 uppercase tracking-wide">{med.form}</p>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="col-span-1 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Dosage</label>
                                <input 
                                    type="text"
                                    list={`dosage-options-${med.id}`}
                                    value={med.selectedDosage} 
                                    onChange={(e) => updateSelectedMed(med.id, 'selectedDosage', e.target.value)} 
                                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" 
                                    placeholder="e.g. 250mg"
                                />
                                <datalist id={`dosage-options-${med.id}`}>
                                    {med.dosages.map(d => <option key={d} value={d} />)}
                                </datalist>
                            </div>
                            
                            <div className="col-span-1 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Frequency</label>
                                <input 
                                    type="text" 
                                    value={med.frequency} 
                                    onChange={(e) => updateSelectedMed(med.id, 'frequency', e.target.value)} 
                                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" 
                                />
                            </div>

                            <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Duration</label>
                                <input 
                                    type="text" 
                                    value={med.duration} 
                                    onChange={(e) => updateSelectedMed(med.id, 'duration', e.target.value)} 
                                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" 
                                />
                            </div>

                            <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Instructions</label>
                                <input 
                                    type="text" 
                                    value={med.instructions} 
                                    onChange={(e) => updateSelectedMed(med.id, 'instructions', e.target.value)} 
                                    className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" 
                                />
                            </div>
                        </div>
                    </div>
                )) : (
                    <div className="bg-white border-2 border-dashed border-gray-200 rounded-xl p-8 sm:p-12 text-center">
                        <div className="mx-auto w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                            <Plus className="text-gray-400" size={32} />
                        </div>
                        <p className="text-gray-600 font-bold text-lg">No medications added</p>
                        <p className="text-sm text-gray-400 mt-1">Search above to add prescriptions</p>
                    </div>
                )}
            </div>
            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-xl mb-6 shadow-sm">
                <h2 className="text-sm font-bold uppercase tracking-wider mb-3 text-gray-500">Additional Notes</h2>
                <textarea className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl h-24 text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent transition-all outline-none resize-none" placeholder="e.g., Follow up in 2 weeks..." value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)}></textarea>
            </div>
            {formError && <ErrorDisplay message={formError} />}
            <div className="flex flex-col sm:flex-row sm:justify-end gap-3 mt-8 pb-4">
                <button onClick={handlePreviewPdf} disabled={isPreviewing || selectedMeds.length === 0} className="w-full sm:w-auto px-5 py-3.5 border-2 border-[#019863] text-[#019863] font-bold rounded-xl flex items-center justify-center hover:bg-emerald-50 active:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all">
                    {isPreviewing ? <Loader variant="button" className="mr-2" /> : <Eye size={18} className="mr-2" />}
                    {isPreviewing ? 'Generating...' : 'Preview PDF'}
                </button>
                <button className="w-full sm:w-auto px-5 py-3.5 border-2 border-gray-200 text-gray-600 font-bold rounded-xl flex items-center justify-center hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 transition-all" disabled>
                    <Save size={18} className="mr-2" /> Save Draft
                </button>
                <button onClick={generateAndUploadPdf} disabled={generatingPdf || isPreviewing || selectedMeds.length === 0} className="w-full sm:w-auto px-6 py-3.5 bg-[#019863] text-white font-bold rounded-xl flex items-center justify-center hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg">
                    {generatingPdf ? <Loader variant="button" className="mr-2" /> : <Send size={18} className="mr-2" />}
                    {generatingPdf ? 'Processing...' : 'Issue Prescription'}
                </button>
            </div>
        </div>
    );
}


