'use client';
import { useState, useRef } from 'react';
import { Upload, FileText, X, Loader2, Camera, Trash2, Check, RefreshCw, Eye, FolderOpen } from 'lucide-react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Compression options — targets ≤800 KB, max 1920px, quality 0.85 (barely perceptible loss)
const COMPRESSION_OPTIONS = {
    maxSizeMB: 0.8,
    maxWidthOrHeight: 1920,
    initialQuality: 0.85,
    useWebWorker: true,       // runs off main thread — UI stays responsive
    preserveExifData: false,  // strip EXIF to save extra bytes
};

// Compress an image file; PDFs and already-small files pass through unchanged
async function compressIfImage(file) {
    if (file.type === 'application/pdf') return file; // skip PDFs
    const sizeInMB = file.size / 1024 / 1024;
    if (sizeInMB <= COMPRESSION_OPTIONS.maxSizeMB) return file; // already small enough
    return imageCompression(file, COMPRESSION_OPTIONS);
}

export default function DocumentUploader({ patientEmail, hospCode, existingDocuments = [], onUploadSuccess }) {
    const [files, setFiles] = useState([]);
    const [notes, setNotes] = useState({});
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState('');
    const [capturedImage, setCapturedImage] = useState(null); // State for the photo preview
    const [viewingImage, setViewingImage] = useState(null); // State for the image viewer modal

    const fileInputRef = useRef(null);
    const cameraInputRef = useRef(null); // Separate ref for the camera input

    // Function to open the standard file dialog
    const triggerFileUpload = () => {
        fileInputRef.current?.click();
    };

    // Function to open the native camera
    const triggerCamera = () => {
        cameraInputRef.current?.click();
    };

    const handleFileChange = (e) => {
        const selectedFiles = Array.from(e.target.files);
        addFilesToState(selectedFiles);
    };

    // Handle the photo captured from the native camera
    const handlePhotoCapture = (e) => {
        const file = e.target.files[0];
        if (file) {
            setCapturedImage(file);
        }
        // Reset the input value to allow capturing the same file again if retaken
        e.target.value = null;
    };
    
    // Central function to add files to the main state, checking the limit
    const addFilesToState = (newFiles) => {
        const totalAfterUpload = existingDocuments.length + files.length + newFiles.length;

        if (totalAfterUpload > 12) {
            toast.error(`You can only add ${12 - (existingDocuments.length + files.length)} more file(s). Maximum is 12.`);
            return;
        }
        
        setError('');
        setFiles(prev => [...prev, ...newFiles]);
    }

    // Confirm the captured photo and add it to the files list
    const confirmCapturedPhoto = () => {
        if (capturedImage) {
            addFilesToState([capturedImage]);
            setCapturedImage(null); // Close the preview modal
        }
    };

    // Discard the captured photo and allow retaking
    const retakePhoto = () => {
        setCapturedImage(null);
        triggerCamera(); // Re-open the camera
    };


    const handleNoteChange = (index, value) => {
        setNotes(prev => ({ ...prev, [index]: value }));
    };

    const removeFile = (index) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        const newNotes = { ...notes };
        delete newNotes[index];
        setNotes(newNotes);
    };

    const uploadFileToCloudinary = async (file) => {
        // Step 1: Compress silently (skipped for PDFs or already-small files)
        const fileToUpload = await compressIfImage(file);
        const savedMB = ((file.size - fileToUpload.size) / 1024 / 1024).toFixed(2);
        if (savedMB > 0) console.info(`[Compression] ${file.name}: saved ${savedMB} MB`);

        // Step 2: Upload compressed file
        const formData = new FormData();
        formData.append('file', fileToUpload);
        formData.append('upload_preset', process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'doctor_profiles');

        const response = await fetch(
            `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload`,
            { method: 'POST', body: formData }
        );

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error?.message || 'Cloudinary upload failed');
        }
        return { imageUrl: data.secure_url, publicId: data.public_id };
    };

    const deleteFromCloudinary = async (publicId) => {
        try {
            await fetch('/api/cloudinary-delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ public_id: publicId }),
            });
        } catch (err) {
            console.error("Failed to delete from Cloudinary:", err);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (files.length === 0) {
            toast.warn('Please select at least one file to upload.');
            return;
        }

        setIsProcessing(true);
        setError('');

        const uploadedCloudinaryFiles = [];
        const toastId = toast.loading(`Uploading ${files.length} file(s)…`);

        try {
            const uploadPromises = files.map(file => uploadFileToCloudinary(file));
            const results = await Promise.all(uploadPromises);

            results.forEach(result => uploadedCloudinaryFiles.push(result));

            const documentsForDB = uploadedCloudinaryFiles.map((uploadedFile, index) => ({
                imageUrl: uploadedFile.imageUrl,
                noteAboutImage: notes[index] || ''
            }));

            const apiResponse = await fetch(`/api/patient-documents/${hospCode}/${patientEmail}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ documents: documentsForDB }),
            });

            const apiResult = await apiResponse.json();

            if (!apiResponse.ok) {
                throw new Error(apiResult.error || 'Failed to save documents to the database.');
            }

            toast.update(toastId, {
                render: `${files.length} document(s) uploaded successfully!`,
                type: 'success',
                isLoading: false,
                autoClose: 3500,
            });
            setFiles([]);
            setNotes({});
            onUploadSuccess();

        } catch (err) {
            toast.update(toastId, {
                render: `Upload failed: ${err.message}`,
                type: 'error',
                isLoading: false,
                autoClose: 4000,
            });
            setError(`Upload failed: ${err.message}`);
            if (uploadedCloudinaryFiles.length > 0) {
                const rollbackPromises = uploadedCloudinaryFiles.map(f => deleteFromCloudinary(f.publicId));
                await Promise.all(rollbackPromises);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDeleteDocument = async (documentId, imageUrl) => {
        toast(
            ({ closeToast }) => (
                <div>
                    <p className="text-sm font-semibold mb-2">Delete this document permanently?</p>
                    <div className="flex gap-2 mt-1">
                        <button
                            onClick={async () => {
                                closeToast();
                                setIsProcessing(true);
                                setError('');
                                const toastId = toast.loading('Deleting document…');
                                try {
                                    const dbDeleteResponse = await fetch(`/api/patient-documents/${hospCode}/${patientEmail}`, {
                                        method: 'DELETE',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ documentId }),
                                    });
                                    const dbDeleteResult = await dbDeleteResponse.json();
                                    if (!dbDeleteResponse.ok) throw new Error(dbDeleteResult.error || 'Failed to delete.');
                                    const publicIdMatch = imageUrl.match(/\/v\d+\/(.+?)\.\w+$/);
                                    if (publicIdMatch?.[1]) await deleteFromCloudinary(publicIdMatch[1]);
                                    toast.update(toastId, { render: 'Document deleted.', type: 'success', isLoading: false, autoClose: 3000 });
                                    onUploadSuccess();
                                } catch (err) {
                                    toast.update(toastId, { render: `Deletion failed: ${err.message}`, type: 'error', isLoading: false, autoClose: 4000 });
                                    setError(`Deletion failed: ${err.message}`);
                                } finally {
                                    setIsProcessing(false);
                                }
                            }}
                            className="px-3 py-1 text-xs font-bold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                        >Yes, delete</button>
                        <button onClick={closeToast} className="px-3 py-1 text-xs font-bold bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">Cancel</button>
                    </div>
                </div>
            ),
            { autoClose: false, closeOnClick: false, draggable: false }
        );
    };

    return (
        <div className="bg-white border border-gray-100 rounded-[2rem] w-full mb-6 overflow-hidden shadow-sm">

            <ToastContainer position="top-center" autoClose={3500} hideProgressBar theme="colored" style={{ zIndex: 9999 }} />

            {/* Full Screen Image Viewer Modal */}
            {viewingImage && (
                <div
                    className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 cursor-zoom-out"
                    onClick={() => setViewingImage(null)}
                >
                    <button
                        className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors text-xl font-bold z-50"
                        aria-label="Close image viewer"
                    >
                        &times;
                    </button>
                    <div className="relative max-w-full max-h-full" onClick={(e) => e.stopPropagation()}>
                        <Image
                            src={viewingImage}
                            alt="Document full view"
                            width={1200}
                            height={800}
                            className="object-contain max-w-[90vw] max-h-[90vh] rounded-2xl"
                        />
                    </div>
                </div>
            )}

            {/* Photo Preview and Retake Modal */}
            {capturedImage && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4">
                    <h3 className="text-white text-lg font-semibold mb-4 tracking-tight">Confirm Photo</h3>
                    <Image
                        src={URL.createObjectURL(capturedImage)}
                        alt="Captured preview"
                        width={800}
                        height={600}
                        className="max-w-full max-h-[70vh] object-contain rounded-2xl"
                    />
                    <div className="absolute bottom-8 flex items-center gap-3">
                        <button onClick={retakePhoto} className="flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-md text-white font-semibold rounded-2xl hover:bg-white/20 transition-colors border border-white/20">
                            <RefreshCw size={18} /> Retake
                        </button>
                        <button onClick={confirmCapturedPhoto} className="flex items-center gap-2 px-6 py-3 bg-emerald-500 text-white font-bold rounded-2xl hover:bg-emerald-400 transition-colors shadow-lg">
                            <Check size={18} /> Use Photo
                        </button>
                    </div>
                </div>
            )}

            {/* ── Elegant Section Header ── */}
            <div className="relative px-6 md:px-8 pt-7 pb-6 border-b border-gray-100 overflow-hidden">
                {/* decorative gradient blob */}
                <div className="absolute -top-6 -right-6 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute -bottom-4 left-8 w-20 h-20 bg-teal-300/10 rounded-full blur-xl pointer-events-none" />

                <div className="relative flex items-center gap-3.5">
                    <div className="flex-shrink-0 w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-md">
                        <FolderOpen className="w-5 h-5 text-white" strokeWidth={2} />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-gray-900 tracking-tight leading-none mb-0.5">Patient Documents</h3>
                        <p className="text-[11px] text-gray-400 font-medium tracking-wide">
                            {existingDocuments.length} of 12 files stored
                        </p>
                    </div>
                </div>
            </div>

            <div className="p-6 md:p-8">

            <div className="mb-6">
                <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-widest mb-4">
                    Uploaded files
                </p>
                {existingDocuments.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {existingDocuments.map((doc) => (
                            <div key={doc._id} className="group relative block">
                                <button 
                                    onClick={() => setViewingImage(doc.imageUrl)}
                                    className="w-full h-full text-left"
                                >
                                    <Image src={doc.imageUrl} alt={doc.noteAboutImage || `Document`} width={150} height={150} className="rounded-lg object-cover w-full h-24" />
                                    <div className="absolute inset-0 bg-black bg-opacity-60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg p-2">
                                        <Eye size={24} className="text-white mb-1" />
                                        <p className="text-white text-xs text-center">{doc.noteAboutImage || 'View Image'}</p>
                                    </div>
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation(); // Prevent modal from opening when deleting
                                        handleDeleteDocument(doc._id, doc.imageUrl)
                                    }}
                                    disabled={isProcessing}
                                    className="absolute top-1 right-1 z-10 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700 disabled:bg-gray-400"
                                    aria-label="Delete document"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-gray-500">No documents have been uploaded yet.</p>
                )}
            </div>

            {existingDocuments.length < 12 && (
                <form onSubmit={handleSubmit}>
                    <div className="border border-dashed border-gray-300 bg-white rounded-2xl p-6 text-center shadow-sm">
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                             {/* Hidden file input for standard uploads */}
                             <input id="file-upload" name="file-upload" type="file" className="sr-only" multiple onChange={handleFileChange} accept="image/*,.pdf" ref={fileInputRef} />
                             
                             {/* Hidden file input for camera capture */}
                             <input id="camera-upload" name="camera-upload" type="file" className="sr-only" accept="image/*" capture="environment" onChange={handlePhotoCapture} ref={cameraInputRef} />

                             <button type="button" onClick={triggerFileUpload} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-md hover:bg-emerald-500 hover:shadow-lg transition-all active:scale-[0.98]">
                                <Upload size={18} /> Upload from Device
                            </button>
                             <button type="button" onClick={triggerCamera} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-white border border-gray-200 hover:border-emerald-200 hover:bg-emerald-50 text-gray-700 rounded-xl text-sm font-semibold transition-all shadow-sm">
                                <Camera size={18} /> Use Camera
                            </button>
                        </div>
                         <p className="text-xs leading-5 text-gray-600 mt-4">You can add {12 - (existingDocuments.length + files.length)} more files.</p>
                    </div>

                    {files.length > 0 && (
                        <div className="mt-6 space-y-3">
                            {files.map((file, index) => (
                                <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 border border-gray-100 rounded-xl overflow-hidden">
                                    <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                                        <FileText className="h-4 w-4 text-emerald-500" />
                                    </div>
                                    <div className="flex-grow min-w-0">
                                        <p className="text-sm font-semibold text-gray-800 truncate">{file.name}</p>
                                        <input
                                            type="text"
                                            placeholder="Add a note (optional)"
                                            value={notes[index] || ''}
                                            onChange={(e) => handleNoteChange(index, e.target.value)}
                                            className="w-full text-sm px-3 py-1.5 mt-1.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white transition-all min-w-0 placeholder-gray-300"
                                            disabled={isProcessing}
                                        />
                                    </div>
                                    <button type="button" onClick={() => removeFile(index)} disabled={isProcessing} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 disabled:opacity-30">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    
                    <div className="mt-6">
                        <button
                            type="submit"
                            disabled={isProcessing || files.length === 0}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold shadow-md hover:from-emerald-500 hover:to-teal-500 hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
                        >
                            {isProcessing ? <Loader2 className="animate-spin h-5 w-5" /> : <Upload size={16} />}
                            {isProcessing ? 'Uploading…' : `Upload ${files.length} File${files.length !== 1 ? 's' : ''}`}
                        </button>
                    </div>
                </form>
            )}

            </div>{/* end inner padding div */}
        </div>
    );
}
