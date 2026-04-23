'use client';
import { useState, useRef } from 'react';
import { Upload, FileText, X, Loader2, Camera, Trash2, Check, RefreshCw, Eye } from 'lucide-react';
import Image from 'next/image';

// This is the updated component with a more advanced camera flow and delete functionality.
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
            setError(`You can only add ${12 - (existingDocuments.length + files.length)} more file(s). Maximum is 12.`);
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
        const formData = new FormData();
        formData.append('file', file);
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
            setError('Please select at least one file to upload.');
            return;
        }
        
        setIsProcessing(true);
        setError('');
        
        const uploadedCloudinaryFiles = [];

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

            alert('Documents uploaded successfully!');
            setFiles([]);
            setNotes({});
            onUploadSuccess();

        } catch (err) {
            setError(`Upload failed: ${err.message}`);
            if (uploadedCloudinaryFiles.length > 0) {
                alert("An error occurred. Rolling back uploads...");
                const rollbackPromises = uploadedCloudinaryFiles.map(f => deleteFromCloudinary(f.publicId));
                await Promise.all(rollbackPromises);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDeleteDocument = async (documentId, imageUrl) => {
        if (!window.confirm("Are you sure you want to permanently delete this document?")) {
            return;
        }

        setIsProcessing(true);
        setError('');

        try {
            const dbDeleteResponse = await fetch(`/api/patient-documents/${hospCode}/${patientEmail}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ documentId }),
            });

            const dbDeleteResult = await dbDeleteResponse.json();
            if (!dbDeleteResponse.ok) {
                throw new Error(dbDeleteResult.error || "Failed to delete document from database.");
            }

            const publicIdMatch = imageUrl.match(/\/v\d+\/(.+?)\.\w+$/);
            if (publicIdMatch && publicIdMatch[1]) {
                const publicId = publicIdMatch[1];
                await deleteFromCloudinary(publicId);
            }

            alert("Document deleted successfully.");
            onUploadSuccess(); 

        } catch (err) {
            const errorMsg = `Deletion failed: ${err.message}`;
            setError(errorMsg);
            alert(errorMsg);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="bg-gray-50/40 border border-gray-100 p-6 md:p-8 rounded-[2rem] w-full mb-6">
            {/* Full Screen Image Viewer Modal */}
            {viewingImage && (
                <div 
                    className="fixed inset-0 bg-black bg-opacity-80 z-50 flex items-center justify-center p-4 cursor-zoom-out" 
                    onClick={() => setViewingImage(null)}
                >
                    <button 
                        className="absolute top-4 right-4 text-white text-4xl font-bold z-50"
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
                            className="object-contain max-w-[90vw] max-h-[90vh] rounded-lg"
                        />
                    </div>
                </div>
            )}

            {/* Photo Preview and Retake Modal */}
            {capturedImage && (
                <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex flex-col items-center justify-center p-4">
                    <h3 className="text-white text-lg font-semibold mb-4">Confirm Photo</h3>
                    <Image 
                        src={URL.createObjectURL(capturedImage)} 
                        alt="Captured preview" 
                        width={800} 
                        height={600} 
                        className="max-w-full max-h-[70vh] object-contain rounded-lg"
                    />
                    <div className="absolute bottom-5 flex items-center gap-4 mt-4">
                        <button 
                            onClick={retakePhoto} 
                            className="flex items-center gap-2 px-6 py-3 bg-gray-600 text-white font-bold rounded-full hover:bg-gray-700 transition-colors"
                        >
                            <RefreshCw size={20} /> Retake
                        </button>
                        <button 
                            onClick={confirmCapturedPhoto} 
                            className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-bold rounded-full hover:bg-indigo-700 transition-colors"
                        >
                            <Check size={24} /> Use Photo
                        </button>
                    </div>
                </div>
            )}
            
            <h3 className="text-sm md:text-base font-bold text-gray-900 px-1 border-b border-gray-100 pb-2 md:pb-4 mb-4">Patient Documents</h3>
            
            <div className="mb-6">
                <h3 className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-4 px-1">
                    Existing Documents ({existingDocuments.length} / 12)
                </h3>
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
                        <div className="mt-6 space-y-4">
                            {files.map((file, index) => (
                                <div key={index} className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                                    <FileText className="h-6 w-6 text-emerald-500 flex-shrink-0" />
                                    <div className="flex-grow min-w-0">
                                        <p className="text-sm font-bold text-gray-700 truncate">{file.name}</p>
                                        <input
                                            type="text"
                                            placeholder="Add a note..."
                                            value={notes[index] || ''}
                                            onChange={(e) => handleNoteChange(index, e.target.value)}
                                            className="w-full text-sm px-3 py-2 mt-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-white transition-all min-w-0"
                                        />
                                    </div>
                                    <button type="button" onClick={() => removeFile(index)} className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0">
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    
                    {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

                    <div className="mt-6">
                        <button
                            type="submit"
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-md hover:bg-emerald-500 hover:shadow-lg transition-all active:scale-[0.98] disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed"
                        >
                            {isProcessing ? <Loader2 className="animate-spin h-5 w-5" /> : null}
                            {isProcessing ? 'Processing...' : `Upload ${files.length} File(s)`}
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}
