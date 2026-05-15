// app/api/[HospCode]/[customerEmail]/route.js
import { connectdb } from '@/database/db';
import { NextResponse } from 'next/server';
import HospitalData from '@/models/HospitalData';
import { Customers } from '@/models/Customers'; // Your Customer model, which is your Patient model
import Doctor from '@/models/doctors'; // Ensure Doctor schema is accessible for teardown
import { withAuth } from '@/app/lib/authMiddleware'; // Adjust path to your authMiddleware
// import cloudinary from '@/app/lib/cloudinary'; // REMOVED: No longer needed for direct PDF URLs

// The `withAuth` middleware will ensure a database connection before the handler runs.

// --- GET a single customer by email ---
async function getCustomerHandler(req, { params, session }) {
    // `session` is provided by `withAuth`, ensuring the user is logged in and authorized.
    const { HospCode } = params;
    const customerEmail = decodeURIComponent(params.customerEmail);

    try {
        const hospital = await HospitalData.findOne({ HospCode }).populate({
            path: 'customers',
            populate: {
                path: 'doctors',
                model: 'Doctor'
            }
        });

        if (!hospital) {
            return NextResponse.json({ msg: 'Hospital not found' }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === customerEmail);

        if (!customer) {
            return NextResponse.json(
                { msg: 'Customer not found. Please register first and wait for approval' },
                { status: 404 }
            );
        }

        // --- REMOVED: Cloudinary Public URL Generation ---
        // The `customer.prescriptionPDFPublicIds` will now be returned directly if needed,
        // or you can choose to omit it from the response entirely if it's no longer relevant
        // to the client-side display without public URLs.
        // For now, we'll return the customer data as is, without modification for PDFs.

        return NextResponse.json({ customer: customer.toObject() }, { status: 200 });
    } catch (error) {
        console.error('Error fetching customer:', error);
        return NextResponse.json(
            { msg: 'Error retrieving customer', details: error.message },
            { status: 500 }
        );
    }
}

// Export the GET handler wrapped with the authentication middleware.
// This ensures that only authenticated and authorized users can access this API endpoint.
export const GET = withAuth(getCustomerHandler, {
    allowedRoles: ['admin' , 'doctor' , 'technician', 'receptionist'], // Admins can always view
    checkOwnership: true,    // Patient or assigned doctor can view their own/their patient's data
    ownershipField: 'customerEmail', // The dynamic URL segment to check ownership against
});


// --- UPDATE a customer's details by email ---
async function putCustomerHandler(req, { params, session }) {
    const { HospCode } = params;
    const customerEmail = decodeURIComponent(params.customerEmail);
    // MODIFIED: Added 'profilePicture' to the destructuring
    const { name, email, phone, localaddress, dob, city, state, allergy, gender, profilePicture } = await req.json();

    try {
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');

        if (!hospital) {
            return NextResponse.json({ msg: 'Hospital not found' }, { status: 404 });
        }

        let customer = hospital.customers.find(cust => cust.email === customerEmail);

        if (!customer) {
            return NextResponse.json(
                { msg: 'Customer not found. Please register first and wait for approval' },
                { status: 404 }
            );
        }

        // Apply updates based on user role and ownership
        if (session.user.role === 'patient' && session.user.email === customerEmail) {
            // Patient can update their own non-sensitive details
            customer.name = name;
            customer.phone = phone;
            customer.localaddress = localaddress;
            customer.dob = dob;
            customer.city = city;
            customer.state = state;
            customer.allergy = allergy;
            customer.gender = gender;
            // MODIFIED: Allow patient to update their own profile picture
            if (profilePicture) customer.profilePicture = profilePicture;

            if (customer.email !== email && email) {
                return NextResponse.json({ msg: 'Patients cannot change their primary email.' }, { status: 403 });
            }
        } else if (session.user.role === 'doctor' || session.user.role === 'receptionist' ) {
            // Doctor/Receptionist can update more patient details
            customer.name = name;
            customer.phone = phone;
            customer.localaddress = localaddress;
            customer.dob = dob;
            customer.city = city;
            customer.state = state;
            customer.allergy = allergy;
            customer.gender = gender;
            if (profilePicture) customer.profilePicture = profilePicture;
            
            if (email && customer.email !== email) {
                const existingCustomer = await Customers.findOne({ email: email, HospCode: HospCode });
                if (existingCustomer) {
                    return NextResponse.json({ msg: 'New email already exists.' }, { status: 409 });
                }
                customer.email = email;
            }
        } else if (session.user.role === 'admin') {
            // Admin can update any of the provided fields
            customer.name = name;
            customer.email = email;
            customer.phone = phone;
            customer.localaddress = localaddress;
            customer.dob = dob;
            customer.city = city;
            customer.state = state;
            customer.allergy = allergy;
            customer.gender = gender;
            // MODIFIED: Allow admin to update the profile picture
            if (profilePicture) customer.profilePicture = profilePicture;

        } else {
            return NextResponse.json({ msg: 'Unauthorized to update this customer.' }, { status: 403 });
        }

        await customer.save(); // Save the updated customer document

        return NextResponse.json(
            { customer, message: 'Customer updated successfully' },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error updating customer:', error);
        return NextResponse.json(
            { msg: 'Failed to update customer', details: error.message },
            { status: 500 }
        );
    }
}

// Export the PUT handler wrapped with the authentication middleware
export const PUT = withAuth(putCustomerHandler, {
    allowedRoles: ['patient', 'doctor', 'admin' ,'receptionist'], // Allowed roles
    checkOwnership: true,    // Checks if session user is the customer or assigned doctor
    ownershipField: 'customerEmail', // The dynamic URL segment to check ownership against
});


// --- DELETE a customer by email ---
async function deleteCustomerHandler(req, { params, session }) {
    const { HospCode } = params;
    const customerEmail = decodeURIComponent(params.customerEmail);

    try {
        const hospital = await HospitalData.findOne({ HospCode }).populate('customers');

        if (!hospital) {
            return NextResponse.json({ msg: 'Hospital not found' }, { status: 404 });
        }

        const customer = hospital.customers.find(cust => cust.email === customerEmail);

        if (!customer) {
            return NextResponse.json(
                { msg: 'Customer not found' },
                { status: 404 }
            );
        }

        // --- AUTHORIZATION FOR DELETE ---
        // Only an 'admin' role should be able to delete a customer.
      if (session.user.role !== 'admin' && session.user.role !== 'doctor' && session.user.role !== 'receptionist') {
    return NextResponse.json({ msg: 'You do not have permission to delete customers.' }, { status: 403 });
}
        // --- END AUTHORIZATION FOR DELETE ---

        // Remove the customer from the Customers collection
        await Customers.deleteOne({ _id: customer._id });

        // Remove the customer reference from the hospital's customers array
        // (This assumes HospitalData.customers stores references, not embedded documents)
        hospital.customers = hospital.customers.filter(cust => cust.email !== customerEmail);
        await hospital.save();

        // Safely detach the deleted patient from ANY and ALL doctors globally
        await Doctor.updateMany(
            { customers: customer._id },
            { $pull: { customers: customer._id } }
        );

        return NextResponse.json(
            { message: 'Customer deleted successfully' },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error deleting customer:', error);
        return NextResponse.json(
            { msg: 'Failed to delete customer', details: error.message },
            { status: 500 }
        );
    }
}

// Export the DELETE handler wrapped with the authentication middleware
export const DELETE = withAuth(deleteCustomerHandler, {
    allowedRoles: ['admin','doctor','receptionist'], // Only 'admin' role is allowed to delete customers.
    checkOwnership: false,   // No ownership check needed for admin delete.
});