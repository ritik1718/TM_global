// app/lib/authMiddleware.js
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { connectdb } from '@/database/db';
import { Customers } from '@/models/Customers';
import Doctor from "@/models/doctors";
import HospitalData from "@/models/HospitalData";
import { Hospitals } from '@/models/HospForm';
import { checkIsSubscribed } from '@/app/lib/subscriptionConfig';

/**
 * Higher-Order Function (HOF) to protect API routes with authentication and authorization.
 * It ensures that only authenticated and authorized users can access specific API endpoints.
 *
 * @param {function} handler - The actual API route handler function (e.g., GET, POST, PUT, DELETE)
 * that will be executed if the user is authorized.
 * @param {object} [options={}] - Configuration options for authorization.
 * @param {string[]} [options.allowedRoles] - An array of roles that are permitted to access this route.
 * Examples: ['admin', 'doctor', 'patient', 'any_authenticated'].
 * If 'any_authenticated' is present, any logged-in user is allowed.
 * If this array is not provided, any authenticated user is allowed by default.
 * @param {boolean} [options.checkOwnership=false] - If true, an additional ownership check is performed.
 * This is useful for routes where users should only access their own data,
 * or data they are specifically linked to (e.g., a doctor's patient).
 * @param {string} [options.ownershipField] - The name of the dynamic URL parameter (e.g., `email`, `Pemail`, `PatientEmail`, `id`)
 * that represents the owner's identifier. If not provided, the middleware will try common names.
 * This parameter's value will be compared against the logged-in user's
 * corresponding session property (e.g., `session.user.email`).
 * @param {boolean} [options.skipHospitalCheck=false] - If true, skips the hospital selection requirement check.
 * Use this ONLY for routes where hospital selection is not required (e.g., /hospitals page itself).
 * @param {boolean} [options.requireHospitalCode=true] - If true (default), requires hospCode to be present.
 * Set to false for routes that work across all hospitals or don't need hospital context.
 * @param {boolean} [options.allowGuest=false] - If true, allows unauthenticated users to access the route.
 * They must still provide hospCode via query parameter. Useful for public data endpoints.
 * @returns {function} An asynchronous function that acts as the middleware wrapper for your API handler.
 */
export const withAuth = (handler, options = {}) => {
  return async (req, context) => {
    // Ensure database connection is established for potential ownership checks
    await connectdb();

    // --- 1. AUTHENTICATION: Verify if the user is logged in ---
    const mockRes = {
      getHeader: (name) => undefined,
      setHeader: (name, value) => {
        if (name.toLowerCase() === 'set-cookie') {
          // console.log("Mock setHeader called for cookie:", value);
        }
      },
    };

    const session = await getServerSession(req, mockRes, authOptions);
    const isAuthenticated = !!(session && session.user && session.user.email);

    console.log(`AuthMiddleware: Authentication status: ${isAuthenticated ? 'Authenticated' : 'Not authenticated'}`);
    if (isAuthenticated) {
      console.log(`AuthMiddleware: User authenticated. Email: ${session.user.email}, Role: ${session.user.role}`);
    }

    // Await context.params to ensure it's resolved before accessing properties
    const params = context?.params ? await context.params : {}; 
    console.log("AuthMiddleware: Route params:", params);

    // --- 2. HANDLE GUEST ACCESS (if allowed) ---
    const allowGuest = options.allowGuest === true;

    if (!isAuthenticated && !allowGuest) {
      console.log("AuthMiddleware: Authentication required and guest access not allowed.");
      return new Response(
        JSON.stringify({ error: "Authentication required. Please log in." }), 
        { status: 401 }
      );
    }

    // --- 3. HOSPITAL CODE DETERMINATION: Get effective HospCode ---
    let effectiveHospCode = null;
    const requireHospitalCode = options.requireHospitalCode !== false; // Default true
    const skipHospitalCheck = options.skipHospitalCheck === true; // Default false

    if (isAuthenticated) {
      // Priority 1: Use hospCode from session (JWT)
      if (session.user.hospCode) {
        effectiveHospCode = session.user.hospCode;
        console.log(`AuthMiddleware: Using HospCode from session (JWT): ${effectiveHospCode}`);
      }
      // Priority 2: Fallback to environment variable (for single-hospital setup)
      else if (process.env.NEXT_PUBLIC_HOSPCODE) {
        effectiveHospCode = process.env.NEXT_PUBLIC_HOSPCODE;
        console.log(`AuthMiddleware: Using HospCode from environment variable: ${effectiveHospCode}`);
      }
    } else if (allowGuest) {
      // For guest users, get hospCode from query parameter
      const url = new URL(req.url);
      effectiveHospCode = url.searchParams.get('hospCode');
      console.log(`AuthMiddleware: Guest access - HospCode from query parameter: ${effectiveHospCode || 'NOT PROVIDED'}`);
    }

    // --- 4. HOSPITAL SELECTION CHECK: Verify hospital is selected (if required) ---
    if (requireHospitalCode && !skipHospitalCheck && !effectiveHospCode) {
      if (allowGuest) {
        console.log("AuthMiddleware: Guest access allowed but hospCode is missing.");
        return new Response(
          JSON.stringify({ 
            error: "Hospital code required", 
            code: "HOSPCODE_REQUIRED",
            message: "Please provide hospCode as a query parameter"
          }), 
          { status: 400 }
        );
      } else {
        console.log("AuthMiddleware: No HospCode found. User needs to select a hospital.");
        return new Response(
          JSON.stringify({ 
            error: "Hospital selection required", 
            redirectTo: "/hospitals",
            code: "HOSPITAL_NOT_SELECTED",
            message: "Please select a hospital to continue"
          }), 
          { status: 428 } // 428 Precondition Required
        );
      }
    }

    console.log(`AuthMiddleware: Effective HospCode for this request: ${effectiveHospCode || 'NONE (not required)'}`);

    // --- 5. AUTHORIZATION (Role-Based): Check user's general permissions based on their role ---
    let authorized = false;
    const userRole = session?.user?.role;

    // If guest access is allowed and user is not authenticated, skip role checks
    if (allowGuest && !isAuthenticated) {
      console.log("AuthMiddleware: Guest access allowed, skipping role-based authorization.");
      authorized = true;
    } else {
      // Perform role-based authorization for authenticated users
      if (options.allowedRoles && Array.isArray(options.allowedRoles)) {
        console.log(`AuthMiddleware: Allowed roles for this route: ${options.allowedRoles.join(', ')}`);
        if (options.allowedRoles.includes('any_authenticated')) {
          authorized = true;
        } else if (userRole && options.allowedRoles.includes(userRole)) {
          authorized = true;
        }
      } else {
        console.log("AuthMiddleware: No specific allowedRoles defined for this route. Allowing any authenticated user.");
        authorized = true;
      }
      console.log(`AuthMiddleware: Role-based authorization result: ${authorized}`);
    }

    // --- 6. AUTHORIZATION (Ownership-Based): Check if the user owns or is responsible for the resource ---
    if (options.checkOwnership && !authorized && isAuthenticated) {
      console.log("AuthMiddleware: Performing ownership check...");
      let targetIdentifier;

      // Prioritize explicit ownershipField from options
      if (options.ownershipField && params[options.ownershipField]) {
        targetIdentifier = decodeURIComponent(params[options.ownershipField]);
        console.log(`AuthMiddleware: Target identifier from explicit ownershipField '${options.ownershipField}': ${targetIdentifier}`);
      } else {
        // Try common parameter names for patient email if ownershipField is not specified
        if (params.email) {
          targetIdentifier = decodeURIComponent(params.email);
          console.log(`AuthMiddleware: Target identifier from 'email' param: ${targetIdentifier}`);
        } else if (params.Pemail) {
          targetIdentifier = decodeURIComponent(params.Pemail);
          console.log(`AuthMiddleware: Target identifier from 'Pemail' param: ${targetIdentifier}`);
        } else if (params.PatientEmail) {
          targetIdentifier = decodeURIComponent(params.PatientEmail);
          console.log(`AuthMiddleware: Target identifier from 'PatientEmail' param: ${targetIdentifier}`);
        }
      }

      if (!targetIdentifier) {
        console.warn("AuthMiddleware: Could not determine target identifier for ownership check from URL parameters.");
        return new Response(
          JSON.stringify({ error: "Missing required identifier for ownership check." }), 
          { status: 400 }
        );
      }

      // Direct ownership: If the logged-in user's email matches the target identifier in the URL
      if (session.user.email === targetIdentifier) {
        authorized = true;
        console.log("AuthMiddleware: Direct ownership match found.");
      }
      // Doctor's responsibility: If the user is a 'doctor' and trying to access a patient's data
      else if (userRole === 'doctor') {
        console.log(`AuthMiddleware: User is a doctor. Checking patientDR for target: ${targetIdentifier}`);
        
        if (!effectiveHospCode) {
          console.warn("AuthMiddleware: Cannot perform doctor ownership check without hospCode.");
          return new Response(
            JSON.stringify({ error: "Hospital context required for this operation." }), 
            { status: 400 }
          );
        }
        
        try {
          const hospital = await HospitalData.findOne({ HospCode: effectiveHospCode })
                                             .populate({
                                                path: 'customers',
                                                match: { email: targetIdentifier }
                                             });

          if (hospital && hospital.customers.length > 0) {
            const patient = hospital.customers[0];
            console.log(`AuthMiddleware: Found patient ${patient.email}. Patient's assigned doctor: ${patient.patientDR}`);
            if (patient.patientDR === session.user.email) {
              authorized = true;
              console.log("AuthMiddleware: Doctor ownership match found.");
            } else {
              console.log("AuthMiddleware: Doctor ownership mismatch.");
            }
          } else {
            console.log("AuthMiddleware: Patient not found in hospital for doctor ownership check.");
          }
        } catch (error) {
          console.error("AuthMiddleware: Error during doctor ownership check:", error);
          return new Response(
            JSON.stringify({ error: "Internal server error during authorization check." }), 
            { status: 500 }
          );
        }
      }
      // Staff override: Admins, technicians, receptionists, and pharmacists can access anything in their hospital context
      else if (['admin', 'technician', 'receptionist', 'pharmacist'].includes(userRole)) {
        authorized = true;
        console.log(`AuthMiddleware: User is ${userRole}, ownership check bypassed.`);
      }
      console.log(`AuthMiddleware: Ownership-based authorization result: ${authorized}`);
    }

    // --- 6.5. SUBSCRIPTION EXPIRED GUARD ---
    // Block write operations if the hospital subscription has expired
    if (authorized && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
      // Don't block requests that don't depend on a hospital code or are perhaps renewal/billing endpoints
      if (effectiveHospCode && !req.url.includes('/api/admin/subscriptions')) {
        let isSubscribed = true;
        
        // Optimize DB calls by checking session token first
        if (session && session.user && session.user.subscriptionEndDate !== undefined) {
            if (session.user.subscriptionEndDate === null) {
                isSubscribed = false;
            } else {
                isSubscribed = new Date() <= new Date(session.user.subscriptionEndDate);
            }
        } else {
            // Fallback to DB for guests or older tokens
            const hospitalFormForSub = await Hospitals.findOne({ HospCode: effectiveHospCode });
            isSubscribed = checkIsSubscribed(hospitalFormForSub);
        }

        if (!isSubscribed) {
            console.log(`AuthMiddleware: Subscription Expired for ${effectiveHospCode}. Blocking ${req.method} request.`);
            return new Response(
                JSON.stringify({ error: "Your hospital's subscription has expired. Please renew to continue making changes." }),
                { status: 402 } // 402 Payment Required
            );
        }
      }
    }

    // --- 7. FINAL AUTHORIZATION DECISION ---
    if (!authorized) {
      console.log(`AuthMiddleware: Final authorization DENIED. User Role: ${userRole || 'guest'}, Route Options: ${JSON.stringify(options)}`);
      return new Response(
        JSON.stringify({ error: "Not authorized to access this resource." }), 
        { status: 403 }
      );
    }
    console.log(`AuthMiddleware: Final authorization GRANTED. User Role: ${userRole || 'guest'}, Route Options: ${JSON.stringify(options)}`);

    // --- 8. EXECUTE THE ACTUAL HANDLER ---
    // Pass effectiveHospCode, session, and guest status along with params
    return handler(req, { 
      params, 
      session: isAuthenticated ? session : null, 
      hospCode: effectiveHospCode,
      isGuest: !isAuthenticated 
    });
  };
};
