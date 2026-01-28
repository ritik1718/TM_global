// app/api/patient-documents/[HospCode]/[Pemail]/route.js
import { NextResponse } from 'next/server';
import { withAuth } from '@/app/lib/authMiddleware';
import { Customers } from '@/models/Customers';
import HospitalData from '@/models/HospitalData';
import { connectdb } from '@/database/db';

/**
 * API route to ADD new documents to a patient's record.
 */
const postHandler = async (req, { params }) => {
    try {
        await connectdb(); // Ensure database is connected

        const { HospCode, Pemail } = params;
        const { documents: newDocuments } = await req.json();

        // 1. Validate request parameters and body
        if (!HospCode || !Pemail) {
            return NextResponse.json({ error: "HospCode and Pemail parameters are required." }, { status: 400 });
        }
        if (!Array.isArray(newDocuments) || newDocuments.length === 0) {
            return NextResponse.json({ error: "A non-empty array of 'documents' is required." }, { status: 400 });
        }
        for (const doc of newDocuments) {
            if (!doc.imageUrl || typeof doc.imageUrl !== 'string') {
                return NextResponse.json({ error: "Each document object must have a valid 'imageUrl'." }, { status: 400 });
            }
        }

        // 2. Find the hospital and patient data
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');
        if (!hospital) {
            return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === Pemail);
        if (!customer) {
            return NextResponse.json({ error: "Customer not found in this hospital." }, { status: 404 });
        }

        // 3. Check if adding the new documents exceeds the 12-document limit
        const currentDocCount = customer.documents ? customer.documents.length : 0;
        const newDocCount = newDocuments.length;
        
        if (currentDocCount + newDocCount > 12) {
            return NextResponse.json({ 
                error: `Cannot add documents. This would exceed the limit of 12. Patient currently has ${currentDocCount} documents.`,
                limit: 12,
                currentCount: currentDocCount,
                attemptedToAdd: newDocCount
            }, { status: 400 });
        }

        // 4. Update the customer's record by pushing new documents
        await Customers.updateOne(
            { _id: customer._id },
            { $push: { documents: { $each: newDocuments } } }
        );

        return NextResponse.json({ message: "Documents added successfully." }, { status: 200 });

    } catch (error) {
        console.error("Error adding documents:", error);
        return NextResponse.json({ error: "An error occurred while adding documents." }, { status: 500 });
    }
};

/**
 * API route to DELETE a specific document from a patient's record.
 */
const deleteHandler = async (req, { params }) => {
    try {
        await connectdb();

        const { HospCode, Pemail } = params;
        const { documentId } = await req.json();

        // 1. Validate request parameters and body
        if (!HospCode || !Pemail) {
            return NextResponse.json({ error: "HospCode and Pemail parameters are required." }, { status: 400 });
        }
        if (!documentId) {
            return NextResponse.json({ error: "A 'documentId' is required in the request body." }, { status: 400 });
        }

        // 2. CORRECTED: Find the hospital first, then the patient within it
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');
        if (!hospital) {
            return NextResponse.json({ error: "Hospital not found." }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === Pemail);
        if (!customer) {
            return NextResponse.json({ error: "Customer not found in this hospital." }, { status: 404 });
        }

        // 3. Update the customer's record by pulling the document from the array
        const updateResult = await Customers.updateOne(
            { _id: customer._id },
            {
                $pull: {
                    documents: { _id: documentId }
                }
            }
        );

        if (updateResult.modifiedCount === 0) {
             return NextResponse.json({ error: "Document not found or already deleted." }, { status: 404 });
        }

        return NextResponse.json({ message: "Document deleted successfully." }, { status: 200 });

    } catch (error) {
        console.error("Error deleting document:", error);
        return NextResponse.json({ error: "An error occurred while deleting the document." }, { status: 500 });
    }
};


// --- EXPORTS ---

// Wrap the POST handler with auth middleware
export const POST = withAuth(postHandler, {
    allowedRoles: ['admin', 'doctor','technician'],
    checkOwnership: true,
    ownershipField: 'Pemail'
});

// Wrap the DELETE handler with auth middleware
export const DELETE = withAuth(deleteHandler, {
    allowedRoles: ['admin', 'doctor','technician'],
    checkOwnership: true,
    ownershipField: 'Pemail'
});
