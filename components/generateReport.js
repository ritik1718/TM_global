'use client';
import { useState, useEffect, useRef } from 'react';
import { Loader2, Download, Camera, X, FileText } from 'lucide-react';
import moment from 'moment';
import { pdf, Document, Page, Text, View, StyleSheet, Image as PdfImage } from '@react-pdf/renderer';
import { useHospCode } from '@/app/lib/hooks/useHospCode';

// Enhanced PDF Document Component - supports all image orientations and PDFs
const styles = StyleSheet.create({
    page: {
        fontFamily: 'Helvetica',
        fontSize: 10,
        paddingTop: 30,
        paddingLeft: 40,
        paddingRight: 40,
        paddingBottom: 30,
        lineHeight: 1.4,
    },
    header: {
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 20,
        borderBottom: '2px solid #333',
        paddingBottom: 10,
    },
    headerLeft: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        flexGrow: 1,
    },
    hospitalInfo: {
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        marginLeft: 15,
    },
    hospitalLogo: {
        width: 60,
        height: 60,
        objectFit: 'contain',
    },
    hospitalName: {
        fontSize: 16,
        fontFamily: 'Helvetica-Bold',
        marginBottom: 3,
        color: '#333',
    },
    hospitalAddress: {
        fontSize: 9,
        color: '#555',
        marginBottom: 2,
        lineHeight: 1.3,
    },
    hospitalContact: {
        fontSize: 9,
        color: '#555',
        lineHeight: 1.3,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
    },
    reportInfo: {
        textAlign: 'right',
        fontSize: 10,
        color: '#555',
        flexShrink: 0,
        fontFamily: 'Helvetica-Bold',
        alignSelf: 'flex-start',
    },
    reportTitle: {
        textAlign: 'center',
        fontSize: 22,
        fontFamily: 'Helvetica-Bold',
        marginBottom: 20,
        color: '#333',
    },
    patientInfoSection: {
        display: 'flex',
        flexDirection: 'row',
        marginBottom: 20,
        borderBottom: '1px solid #eee',
        paddingBottom: 20,
        alignItems: 'flex-start',
    },
    profilePicture: {
        width: 80,
        height: 80,
        borderRadius: 8,
        marginRight: 20,
        objectFit: 'cover',
        border: '2px solid #ddd',
    },
    infoTable: {
        flex: 1,
    },
    patientName: {
        fontSize: 18,
        fontFamily: 'Helvetica-Bold',
        marginBottom: 10,
        color: '#333',
    },
    infoRow: {
        display: 'flex',
        flexDirection: 'row',
        marginBottom: 4,
        alignItems: 'center',
        minHeight: 14,
    },
    infoLabel: {
        fontFamily: 'Helvetica-Bold',
        marginRight: 8,
        width: 90,
        color: '#444',
    },
    infoValue: {
        fontFamily: 'Helvetica',
        flex: 1,
        color: '#666',
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 14,
        fontFamily: 'Helvetica-Bold',
        borderBottom: '1px solid #ccc',
        paddingBottom: 4,
        marginBottom: 10,
        color: '#333',
    },
    grid: {
        display: 'flex',
        flexDirection: 'row',
        gap: 20,
        marginBottom: 15,
    },
    gridColumn: {
        flex: 1,
    },
    prescriptionTable: {
        display: "table",
        width: "100%",
        borderStyle: "solid",
        borderWidth: 1,
        borderColor: '#ccc',
        borderRightWidth: 0,
        borderBottomWidth: 0,
        marginTop: 5,
    },
    tableRow: {
        margin: "auto",
        flexDirection: "row"
    },
    tableColHeader: {
        width: "33.33%",
        borderStyle: "solid",
        borderWidth: 1,
        borderColor: '#ccc',
        borderLeftWidth: 0,
        borderTopWidth: 0,
        backgroundColor: '#f8f9fa',
        padding: 8,
        fontFamily: 'Helvetica-Bold',
        fontSize: 10,
    },
    tableCol: {
        width: "33.33%",
        borderStyle: "solid",
        borderWidth: 1,
        borderColor: '#ccc',
        borderLeftWidth: 0,
        borderTopWidth: 0,
        padding: 8,
        fontSize: 9,
    },
    documentContainer: {
        marginTop: 15,
        marginBottom: 15,
        padding: 0,
        pageBreakBefore: 'always',
        display: 'flex',
        flexDirection: 'column',
        minHeight: '90%',
    },
    documentHeader: {
        padding: '12px 15px',
        backgroundColor: '#f8f9fa',
        borderBottom: '2px solid #dee2e6',
        marginBottom: 0,
    },
    documentTitle: {
        fontSize: 14,
        fontFamily: 'Helvetica-Bold',
        marginBottom: 5,
        color: '#333',
    },
    documentNote: {
        fontSize: 10,
        fontStyle: 'italic',
        color: '#666',
        marginBottom: 2,
    },
    imageContainer: {
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '20px',
        backgroundColor: '#ffffff',
    },
    documentImage: {
        maxWidth: '100%',
        maxHeight: '100%',
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
        border: '1px solid #e0e0e0',
        borderRadius: '4px',
    },
    horizontalImageContainer: {
        flex: 1,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '10px',
        backgroundColor: '#ffffff',
    },
    horizontalImage: {
        maxWidth: '100%',
        maxHeight: '100%',
        width: '100%',
        height: 'auto',
        objectFit: 'contain',
        border: '1px solid #e0e0e0',
        borderRadius: '4px',
    },
    documentFooter: {
        padding: '10px 15px',
        borderTop: '1px solid #dee2e6',
        backgroundColor: '#f8f9fa',
        textAlign: 'center',
    },
    documentFooterText: {
        fontSize: 9,
        color: '#666',
    },
    watermark: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(-45deg)',
        fontSize: 48,
        color: '#f0f0f0',
        fontFamily: 'Helvetica-Bold',
        zIndex: -1,
    },
    appointmentInfo: {
        marginBottom: 8,
    },
    appointmentText: {
        marginBottom: 3,
        fontSize: 10,
    },
    allergyText: {
        fontSize: 10,
        color: '#666',
    },
    summaryNote: {
        fontSize: 9,
        color: '#666',
        marginTop: 5,
        fontStyle: 'italic',
    },
    pdfLinkContainer: {
        padding: '15px',
        backgroundColor: '#fff3cd',
        border: '1px solid #ffc107',
        borderRadius: '4px',
        marginTop: '10px',
    },
    pdfLinkText: {
        fontSize: 10,
        color: '#856404',
        marginBottom: 3,
    },
    pdfLink: {
        fontSize: 9,
        color: '#0066cc',
        textDecoration: 'underline',
    }
});

// Function to check if document is a PDF
const isPdfDocument = (url) => {
    if (!url) return false;
    return url.toLowerCase().endsWith('.pdf') || url.toLowerCase().includes('.pdf?');
};

// Function to check if image is vertical (height >= width)
const getImageOrientation = async (imageUrl) => {
    try {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const orientation = img.height >= img.width ? 'vertical' : 'horizontal';
                resolve({ orientation, width: img.width, height: img.height });
            };
            img.onerror = () => {
                resolve({ orientation: 'vertical', width: 0, height: 0 });
            };
            img.src = imageUrl;
        });
    } catch (error) {
        console.log('Error checking image orientation:', error);
        return { orientation: 'vertical', width: 0, height: 0 };
    }
};

const PatientReportPDF = ({ patientInfo, hospitalInfo, documents, pdfDocuments }) => (
    <Document>
        <Page size="A4" style={styles.page}>
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    {hospitalInfo?.logo?.url && (
                        <PdfImage style={styles.hospitalLogo} src={hospitalInfo.logo.url} />
                    )}
                    <View style={styles.hospitalInfo}>
                        <Text style={styles.hospitalName}>
                            {hospitalInfo?.Hospitalname || 'Medical Center'}
                        </Text>
                        <Text style={styles.hospitalAddress}>
                            {hospitalInfo?.localaddress || 'Address not available'}
                        </Text>
                        <Text style={styles.hospitalAddress}>
                            {hospitalInfo?.city || 'City not available'}
                        </Text>
                        <Text style={styles.hospitalContact}>
                            Phone: {hospitalInfo?.phone || 'N/A'} | Email: {hospitalInfo?.email || 'N/A'}
                        </Text>
                    </View>
                </View>
                <View style={styles.reportInfo}>
                    <Text>Patient Medical Report</Text>
                    <Text>{moment().format('LL')}</Text>
                </View>
            </View>

            <Text style={styles.reportTitle}>Confidential Medical Report</Text>

            <View style={styles.patientInfoSection}>
                {patientInfo.profilePicture && (
                    <PdfImage style={styles.profilePicture} src={patientInfo.profilePicture} />
                )}
                <View style={styles.infoTable}>
                    <Text style={styles.patientName}>{patientInfo.name}</Text>
                    <View style={styles.grid}>
                        <View style={styles.gridColumn}>
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Date of Birth:</Text>
                                <Text style={styles.infoValue}>
                                    {moment(patientInfo.dob).format('LL')}
                                </Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Gender:</Text>
                                <Text style={styles.infoValue}>{patientInfo.gender}</Text>
                            </View>
                        </View>
                        <View style={styles.gridColumn}>
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Phone:</Text>
                                <Text style={styles.infoValue}>{patientInfo.phone}</Text>
                            </View>
                            <View style={styles.infoRow}>
                                <Text style={styles.infoLabel}>Email:</Text>
                                <Text style={styles.infoValue}>{patientInfo.email}</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </View>

            <View style={styles.grid}>
                <View style={styles.gridColumn}>
                    <Text style={styles.sectionTitle}>Latest Appointment</Text>
                    <View style={styles.appointmentInfo}>
                        {patientInfo.appointmentStatus === "Approved" && patientInfo.Pdate?.length > 0 ? (
                            <View>
                                <Text style={styles.appointmentText}>
                                    <Text style={{ fontFamily: 'Helvetica-Bold' }}>Date:</Text> {moment(patientInfo.Pdate.at(-1)).format('LL')}
                                </Text>
                                <Text style={styles.appointmentText}>
                                    <Text style={{ fontFamily: 'Helvetica-Bold' }}>Time:</Text> {patientInfo.Ptime.at(-1)}
                                </Text>
                                <Text style={styles.appointmentText}>
                                    <Text style={{ fontFamily: 'Helvetica-Bold' }}>Status:</Text> Approved
                                </Text>
                            </View>
                        ) : (
                            <Text style={styles.appointmentText}>No active appointment on record.</Text>
                        )}
                    </View>
                </View>
                <View style={styles.gridColumn}>
                    <Text style={styles.sectionTitle}>Allergies</Text>
                    <Text style={styles.allergyText}>
                        {patientInfo.allergy || 'None reported'}
                    </Text>
                </View>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Latest Prescription</Text>
                {patientInfo.Prescription?.length > 0 ? (
                    <View style={styles.prescriptionTable}>
                        <View style={styles.tableRow}>
                            <Text style={styles.tableColHeader}>Medicine</Text>
                            <Text style={styles.tableColHeader}>Dose</Text>
                            <Text style={styles.tableColHeader}>Frequency</Text>
                        </View>
                        {patientInfo.Prescription.at(-1).map((med, i) => (
                            <View key={i} style={styles.tableRow}>
                                <Text style={styles.tableCol}>{med.medicine}</Text>
                                <Text style={styles.tableCol}>{med.dose}</Text>
                                <Text style={styles.tableCol}>{med.frequency}</Text>
                            </View>
                        ))}
                    </View>
                ) : (
                    <Text>No prescription on record.</Text>
                )}
            </View>

            {documents?.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Medical Documents Summary</Text>
                    <Text>Total documents included: {documents.length} images</Text>
                    {pdfDocuments?.length > 0 && (
                        <Text>PDF documents: {pdfDocuments.length} (see links below)</Text>
                    )}
                    <Text style={styles.summaryNote}>
                        Note: All medical images are included in this report. PDF documents are referenced with download links.
                    </Text>
                </View>
            )}

            {/* PDF Document Links Section */}
            {pdfDocuments?.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>PDF Medical Documents</Text>
                    {pdfDocuments.map((doc, i) => (
                        <View key={doc._id} style={styles.pdfLinkContainer}>
                            <Text style={styles.pdfLinkText}>
                                📄 PDF Document {i + 1}: {doc.noteAboutImage || 'Medical Document'}
                            </Text>
                            <Text style={styles.pdfLink}>
                                {doc.imageUrl}
                            </Text>
                        </View>
                    ))}
                </View>
            )}
        </Page>

        {/* Individual pages for each image document */}
        {documents?.map((doc, i) => (
            <Page key={doc._id} size="A4" style={styles.page} orientation={doc.orientation === 'horizontal' ? 'landscape' : 'portrait'}>
                <View style={styles.documentHeader}>
                    <Text style={styles.documentTitle}>
                        Medical Document {i + 1} {doc.orientation === 'horizontal' ? '(Landscape)' : '(Portrait)'}
                    </Text>
                    {doc.noteAboutImage && (
                        <Text style={styles.documentNote}>Note: {doc.noteAboutImage}</Text>
                    )}
                    <Text style={styles.documentNote}>
                        Patient: {patientInfo.name} | Date: {moment().format('LL')}
                    </Text>
                </View>

                <View style={doc.orientation === 'horizontal' ? styles.horizontalImageContainer : styles.imageContainer}>
                    <PdfImage 
                        style={doc.orientation === 'horizontal' ? styles.horizontalImage : styles.documentImage} 
                        src={doc.imageUrl} 
                    />
                </View>

                <View style={styles.documentFooter}>
                    <Text style={styles.documentFooterText}>
                        {hospitalInfo?.Hospitalname || 'Medical Center'} | Confidential Medical Document
                    </Text>
                </View>

                <Text style={styles.watermark}>CONFIDENTIAL</Text>
            </Page>
        ))}
    </Document>
);

export default function GenerateReport({ 
    patientInfo, 
    isProcessing, 
    onImageCaptureAttempt,
    showRetakeModal = false,
    onRetakePhoto,
    onCloseModal 
}) {
    const { hospCode } = useHospCode();
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [hospitalInfo, setHospitalInfo] = useState(null);
    const [isHospitalInfoLoading, setIsHospitalInfoLoading] = useState(true);
    const [error, setError] = useState('');
    const [processedDocuments, setProcessedDocuments] = useState({ images: [], pdfs: [] });
    const [isProcessingDocs, setIsProcessingDocs] = useState(false);
    const fileInputRef = useRef(null);

    // Fetch hospital data when the component mounts or hospCode changes
    useEffect(() => {
        const fetchHospitalData = async () => {
            if (!hospCode) {
                setIsHospitalInfoLoading(false);
                return;
            }

            setIsHospitalInfoLoading(true);
            try {
                const res = await fetch(`/api/get-hospital/${hospCode}`);
                if (!res.ok) {
                    throw new Error('Failed to fetch hospital data');
                }
                const data = await res.json();
                setHospitalInfo(data);
            } catch (err) {
                console.error("Error fetching hospital data:", err);
                setError("Could not load hospital information for the report.");
            } finally {
                setIsHospitalInfoLoading(false);
            }
        };
        fetchHospitalData();
    }, [hospCode]);

    // Process all documents (images and PDFs) when patientInfo changes
    useEffect(() => {
        const processDocuments = async () => {
            if (!patientInfo?.documents?.length) {
                setProcessedDocuments({ images: [], pdfs: [] });
                return;
            }

            setIsProcessingDocs(true);
            try {
                const images = [];
                const pdfs = [];
                
                for (const doc of patientInfo.documents) {
                    // Check if it's a PDF
                    if (isPdfDocument(doc.imageUrl)) {
                        pdfs.push(doc);
                    } else {
                        // It's an image - get orientation
                        const { orientation } = await getImageOrientation(doc.imageUrl);
                        images.push({ ...doc, orientation });
                    }
                }
                
                setProcessedDocuments({ images, pdfs });
            } catch (error) {
                console.error('Error processing documents:', error);
                setProcessedDocuments({ 
                    images: patientInfo.documents.filter(d => !isPdfDocument(d.imageUrl)).map(d => ({ ...d, orientation: 'vertical' })),
                    pdfs: patientInfo.documents.filter(d => isPdfDocument(d.imageUrl))
                });
            } finally {
                setIsProcessingDocs(false);
            }
        };

        processDocuments();
    }, [patientInfo]);

    // Handle file input for image capture
    const handleImageCapture = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        try {
            // Proceed with upload regardless of orientation
            if (onImageCaptureAttempt) {
                onImageCaptureAttempt(file);
            }
        } catch (error) {
            console.error('Error processing image:', error);
            alert('Error processing image. Please try again.');
        }
    };

    const handleGenerateReport = async () => {
        if (!hospitalInfo) {
            alert('Hospital information is not available. Please try again later.');
            return;
        }

        if (!hospCode) {
            alert('Please select a hospital first.');
            return;
        }

        setIsGeneratingPdf(true);
        setError('');
        
        const totalImagePages = processedDocuments.images.length;
        const totalPdfs = processedDocuments.pdfs.length;
        const totalPages = 1 + totalImagePages;
        
        const message = totalPdfs > 0 
            ? `Generating PDF with ${totalPages} pages (${totalImagePages} images, ${totalPdfs} PDF links). This may take a moment...`
            : `Generating PDF with ${totalPages} pages (${totalImagePages} medical images). This may take a moment...`;
        
        alert(message);
        
        try {
            const blob = await pdf(
                <PatientReportPDF 
                    patientInfo={patientInfo} 
                    hospitalInfo={hospitalInfo} 
                    documents={processedDocuments.images}
                    pdfDocuments={processedDocuments.pdfs}
                />
            ).toBlob();
            
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `Patient_Report_${patientInfo.name.replace(/\s/g, '_')}_${moment().format('YYYY-MM-DD')}.pdf`;
            document.body.appendChild(link);
            link.click();
            
            document.body.removeChild(link);
            URL.revokeObjectURL(url);

            const successMessage = totalPdfs > 0
                ? `PDF generated successfully! ${totalPages} pages with ${totalImagePages} images and ${totalPdfs} PDF document links.`
                : `PDF generated successfully! ${totalPages} pages including ${totalImagePages} medical images.`;
            
            alert(successMessage);

        } catch (err) {
            console.error("Error generating PDF:", err);
            setError("Failed to generate PDF report.");
            alert("An error occurred while generating the PDF report.");
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    const isLoading = isProcessing || isGeneratingPdf || !patientInfo || isHospitalInfoLoading || isProcessingDocs;
    const totalDocuments = patientInfo?.documents?.length || 0;
    const { images, pdfs } = processedDocuments;

    return (
        <div className="mt-6 border-t pt-6">
            {/* Hidden file input for image/document capture */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                capture="environment"
                onChange={handleImageCapture}
                className="hidden"
            />

            <h2 className="text-lg font-bold mb-4 text-gray-900">Patient Report</h2>
            <p className="text-sm text-gray-600 mb-2">
                Generate a complete PDF report containing patient details, latest appointment, prescription, and all medical documents.
            </p>
            
            {totalDocuments > 0 && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                        📊 <strong>Document Analysis:</strong> {images.length} images and {pdfs.length} PDF documents ready for report.
                    </p>
                    {images.length > 0 && (
                        <p className="text-xs text-blue-600 mt-1">
                            • Images: {images.filter(d => d.orientation === 'vertical').length} portrait, {images.filter(d => d.orientation === 'horizontal').length} landscape
                        </p>
                    )}
                    {pdfs.length > 0 && (
                        <p className="text-xs text-blue-600 mt-1">
                            • PDF documents will be included as downloadable links
                        </p>
                    )}
                </div>
            )}

            {/* Add Camera/Document Button */}
            <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 mb-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
            >
                <Camera size={16} />
                <FileText size={16} />
                Capture Document (Photo or PDF)
            </button>

            <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isLoading || !hospCode}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold hover:bg-teal-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
                {isLoading ? <Loader2 className="animate-spin h-5 w-5" /> : <Download size={16} />}
                {isGeneratingPdf ? 'Generating Report...' 
                 : isHospitalInfoLoading ? 'Loading Hospital Data...'
                 : isProcessingDocs ? 'Analyzing Documents...'
                 : !hospCode ? 'No Hospital Selected'
                 : `Download Report (${1 + images.length} pages${pdfs.length > 0 ? ` + ${pdfs.length} PDFs` : ''})`}
            </button>
            
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
    );
}
