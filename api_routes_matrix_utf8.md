# API Route Access Matrix

This matrix outlines the folder-wise access control for all API routes.

| API Route | Uses Auth? | Allowed Roles / Access |
| :--- | :---: | :--- |
| `[HospCode]/[customerEmail]` | Yes (withAuth Middleware) | admin, doctor, technician, patient |
| `add-to-collabrator/[hospCode]/[dr-mail]/[patient_id]` | No Auth (Public) | All |
| `All-done-status/[HospCode]/[PatientEmail]` | Yes (withAuth Middleware) | admin, doctor, patient |
| `all-patients/[HospCode]` | Yes (withAuth Middleware) | admin, technician, receptionist |
| `all-technicians/[hospCode]` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `appointments/send-invite/[HospCode]` | No Auth (Public) | All |
| `auth/[...nextauth]` | No Auth (Public) | All |
| `auth/set-hospital` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `cancleAppointment/[HospCode]/[PatientEmail]` | Yes (withAuth Middleware) | admin, doctor, patient |
| `cloudinary-delete` | No Auth (Public) | All |
| `customerdate/[HospCode]` | No Auth (Public) | All |
| `customers/[HospCode]` | No Auth (Public) | All |
| `DoctorAuth` | No Auth (Public) | All |
| `dr-profiles/[HospCode]` | Yes (withAuth Middleware) | admin |
| `drPost` | Yes (withAuth Middleware) | admin |
| `edit-technician/[HospCode]/[techEmail]` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `get-appointment` | No Auth (Public) | All |
| `get-doctors/[HospCode]` | No Auth (Public) | All |
| `get-hospital/[HospCode]` | No Auth (Public) | All |
| `get-logo-name/[HospCode]` | No Auth (Public) | All |
| `get-patients` | No Auth (Public) | All |
| `get-prescription/[HospCode]` | No Auth (Public) | All |
| `get-private-pdf-url` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `get-single-dr/[HospCode]/[drEmail]` | No Auth (Public) | All |
| `hospitals/[HospCode]` | No Auth (Public) | All |
| `hospitals/all` | No Auth (Public) | All |
| `hospitals/city/[city]` | No Auth (Public) | All |
| `hospitals/nearby` | No Auth (Public) | All |
| `hospitals/pincode/[pincode]` | No Auth (Public) | All |
| `hospitals/search` | No Auth (Public) | All |
| `hospitals/stats` | No Auth (Public) | All |
| `invitations/[code]` | No Auth (Public) | All |
| `invitations/[code]/accept` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `invitations/[code]/reject` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `invitations/generate` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `invitations/patient-codes` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `invitations/pending` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `invitations/sent` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `Not-Approved-Post/[HospCode]/[PatientEmail]` | Yes (withAuth Middleware) | admin, doctor, patient |
| `patient-documents/[HospCode]/[Pemail]` | Yes (withAuth Middleware) | admin, doctor, technician |
| `PatientDate/[HospCode]/[PatientEmail]` | No Auth (Public) | All |
| `PostPrescription/[HospCode]/[Pemail]` | Yes (withAuth Middleware) | admin, doctor |
| `prescriptionUpdate/[HospCode]` | Yes (withAuth Middleware) | admin, doctor |
| `receptionists/[HospCode]` | Yes (withAuth Middleware) | admin |
| `receptionists/[HospCode]/[id]` | Yes (withAuth Middleware) | admin |
| `send-sms` | No Auth (Public) | All |
| `sign-upload` | Yes (getServerSession) | Authenticated Users (Determined Implementation) |
| `technicians/[HospCode]` | Yes (withAuth Middleware) | admin |
| `testingApi/[HospCode]` | No Auth (Public) | All |

