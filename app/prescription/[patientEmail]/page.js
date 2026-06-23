'use client'
import React, { useState, useEffect, useRef } from 'react';
import { useSession } from "next-auth/react";
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Calendar, Printer, Search, Plus, X, Save, Send, Eye, Download, AlertCircle, ChevronDown, Stethoscope } from 'lucide-react';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { pdf } from '@react-pdf/renderer';
import { useHospCode } from '@/app/lib/hooks/useHospCode';
import Loader from '@/components/Loader';

// --- SPECIALTY TEMPLATES DEFINITION ---
const SPECIALTY_TEMPLATES = [
    {
        id: 'general', label: 'General Physician', icon: '🩺',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Fever, cough for 3 days' },
            { key: 'temperature', label: 'Temperature (°F)', type: 'text', placeholder: 'e.g., 98.6' },
            { key: 'bloodPressure', label: 'Blood Pressure (mmHg)', type: 'text', placeholder: 'e.g., 120/80' },
            { key: 'pulse', label: 'Pulse (bpm)', type: 'text', placeholder: 'e.g., 72' },
            { key: 'spo2', label: 'SpO2 (%)', type: 'text', placeholder: 'e.g., 98' },
            { key: 'weight', label: 'Weight (kg)', type: 'text', placeholder: 'e.g., 70' },
            { key: 'diagnosis', label: 'Diagnosis / Impression', type: 'textarea', placeholder: 'e.g., Viral upper respiratory tract infection' },
            { key: 'advice', label: 'Advice', type: 'textarea', placeholder: 'e.g., Rest, adequate hydration, follow up in 5 days' },
        ]
    },
    {
        id: 'cardiologist', label: 'Cardiologist', icon: '❤️',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Chest pain, palpitations' },
            { key: 'bloodPressure', label: 'Blood Pressure (mmHg)', type: 'text', placeholder: 'e.g., 140/90' },
            { key: 'heartRate', label: 'Heart Rate (bpm)', type: 'text', placeholder: 'e.g., 88' },
            { key: 'ecgFindings', label: 'ECG Findings', type: 'textarea', placeholder: 'e.g., Sinus rhythm, no ST changes' },
            { key: 'cholesterol', label: 'Cholesterol (mg/dL)', type: 'text', placeholder: 'e.g., LDL 130, HDL 45' },
            { key: 'lvef', label: 'LVEF (%)', type: 'text', placeholder: 'e.g., 55' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Hypertensive heart disease' },
            { key: 'lifestyleAdvice', label: 'Lifestyle Advice', type: 'textarea', placeholder: 'e.g., Low sodium diet, 30 min walk daily, avoid smoking' },
        ]
    },
    {
        id: 'orthopedist', label: 'Orthopedist', icon: '🦴',
        fields: [
            { key: 'affectedArea', label: 'Affected Joint / Area', type: 'text', placeholder: 'e.g., Right knee, lumbar spine' },
            { key: 'painScore', label: 'Pain Score (0–10)', type: 'text', placeholder: 'e.g., 7/10' },
            { key: 'rangeOfMotion', label: 'Range of Motion', type: 'textarea', placeholder: 'e.g., Flexion 90°, Extension 0°, limited by pain' },
            { key: 'clinicalFindings', label: 'Clinical Findings', type: 'textarea', placeholder: 'e.g., Tenderness over medial joint line, positive McMurray test' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Medial meniscus tear, right knee' },
            { key: 'physioAdvice', label: 'Physiotherapy Advice', type: 'textarea', placeholder: 'e.g., Quadriceps strengthening exercises, 3x/week for 6 weeks' },
        ]
    },
    {
        id: 'dermatologist', label: 'Dermatologist', icon: '🧴',
        fields: [
            { key: 'affectedArea', label: 'Affected Skin Area', type: 'text', placeholder: 'e.g., Face, forearms' },
            { key: 'lesionDescription', label: 'Lesion Description', type: 'textarea', placeholder: 'e.g., Multiple erythematous papules, non-scaly, 2–5mm' },
            { key: 'skinType', label: 'Skin Type (Fitzpatrick)', type: 'text', placeholder: 'e.g., Type III' },
            { key: 'associatedSymptoms', label: 'Associated Symptoms', type: 'text', placeholder: 'e.g., Pruritus, burning' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Acne vulgaris, mild-moderate grade' },
            { key: 'lifestyleAdvice', label: 'Lifestyle Advice', type: 'textarea', placeholder: 'e.g., Avoid sun exposure, use non-comedogenic moisturizer' },
        ]
    },
    {
        id: 'pediatrician', label: 'Pediatrician', icon: '👶',
        fields: [
            { key: 'weight', label: 'Weight (kg)', type: 'text', placeholder: 'e.g., 12.5' },
            { key: 'height', label: 'Height (cm)', type: 'text', placeholder: 'e.g., 85' },
            { key: 'headCircumference', label: 'Head Circumference (cm)', type: 'text', placeholder: 'e.g., 46' },
            { key: 'temperature', label: 'Temperature (°F)', type: 'text', placeholder: 'e.g., 100.4' },
            { key: 'developmentalMilestones', label: 'Developmental Milestones', type: 'textarea', placeholder: 'e.g., Walking at 12 months, speaking 10 words' },
            { key: 'vaccinationStatus', label: 'Vaccination Status', type: 'textarea', placeholder: 'e.g., Up to date, DPT 3rd dose given today' },
            { key: 'chiefComplaint', label: 'Symptoms / Chief Complaint', type: 'textarea', placeholder: 'e.g., Fever for 2 days, runny nose' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'text', placeholder: 'e.g., Acute otitis media' },
            { key: 'advice', label: 'Advice to Parent', type: 'textarea', placeholder: 'e.g., Paracetamol for fever, review in 3 days' },
        ]
    },
    {
        id: 'psychiatrist', label: 'Psychiatrist', icon: '🧠',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Low mood, sleep disturbance for 3 months' },
            { key: 'mentalStatus', label: 'Mental Status Examination', type: 'textarea', placeholder: 'e.g., Conscious, oriented, affect blunted, speech slow' },
            { key: 'moodAffect', label: 'Mood / Affect', type: 'text', placeholder: 'e.g., Depressed mood, restricted affect' },
            { key: 'cognitiveFunction', label: 'Cognitive Function', type: 'text', placeholder: 'e.g., Attention intact, memory mildly impaired' },
            { key: 'diagnosis', label: 'Diagnosis (ICD-10)', type: 'textarea', placeholder: 'e.g., Major Depressive Disorder (F32.1)' },
            { key: 'therapyAdvice', label: 'Therapy Advice', type: 'textarea', placeholder: 'e.g., Cognitive Behavioral Therapy, weekly sessions' },
        ]
    },
    {
        id: 'gynecologist', label: 'Gynecologist', icon: '🌸',
        fields: [
            { key: 'lmp', label: 'LMP (Last Menstrual Period)', type: 'text', placeholder: 'e.g., 15/05/2026' },
            { key: 'cycleDetails', label: 'Cycle Details', type: 'text', placeholder: 'e.g., 28-day cycle, regular, 5 days flow' },
            { key: 'pregnancyStatus', label: 'Pregnancy Status', type: 'text', placeholder: 'e.g., G2P1L1, 12 weeks POG / Not pregnant' },
            { key: 'pelvicExam', label: 'Pelvic Exam Findings', type: 'textarea', placeholder: 'e.g., Uterus normal size, no adnexal mass' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., PCOS, irregular cycles' },
            { key: 'advice', label: 'Advice', type: 'textarea', placeholder: 'e.g., Weight management, OCP initiation, follow up in 1 month' },
        ]
    },
    {
        id: 'ophthalmologist', label: 'Ophthalmologist', icon: '👁️',
        fields: [
            { key: 'visionRight', label: 'Visual Acuity – Right Eye', type: 'text', placeholder: 'e.g., 6/6' },
            { key: 'visionLeft', label: 'Visual Acuity – Left Eye', type: 'text', placeholder: 'e.g., 6/12' },
            { key: 'iopRight', label: 'IOP – Right Eye (mmHg)', type: 'text', placeholder: 'e.g., 14' },
            { key: 'iopLeft', label: 'IOP – Left Eye (mmHg)', type: 'text', placeholder: 'e.g., 16' },
            { key: 'fundusFindings', label: 'Fundus Findings', type: 'textarea', placeholder: 'e.g., Cup-disc ratio 0.4, normal fundus' },
            { key: 'refractionRx', label: 'Spectacle Prescription', type: 'textarea', placeholder: 'e.g., RE: -1.5 DS, LE: -1.75 DS' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'text', placeholder: 'e.g., Myopia OU, mild' },
            { key: 'recommendations', label: 'Recommendations', type: 'textarea', placeholder: 'e.g., Glasses prescribed, review in 6 months' },
        ]
    },
    {
        id: 'ent', label: 'ENT Specialist', icon: '👂',
        fields: [
            { key: 'earExam', label: 'Ear Examination', type: 'textarea', placeholder: 'e.g., TM intact bilaterally, no discharge' },
            { key: 'noseExam', label: 'Nose Examination', type: 'textarea', placeholder: 'e.g., Mild septal deviation, turbinate hypertrophy' },
            { key: 'throatExam', label: 'Throat Examination', type: 'textarea', placeholder: 'e.g., Tonsils T2-T2, pharynx congested' },
            { key: 'hearing', label: 'Hearing Assessment', type: 'text', placeholder: 'e.g., Rinne positive bilaterally, Weber central' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Chronic allergic rhinitis, bilateral' },
            { key: 'treatment', label: 'Treatment Plan', type: 'textarea', placeholder: 'e.g., Saline nasal rinse, avoid allergens' },
        ]
    },
    {
        id: 'neurologist', label: 'Neurologist', icon: '🔬',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Severe headache, vomiting for 1 day' },
            { key: 'gcs', label: 'GCS Score (E/V/M)', type: 'text', placeholder: 'e.g., E4V5M6 = 15' },
            { key: 'cranialNerves', label: 'Cranial Nerves', type: 'textarea', placeholder: 'e.g., CN II–XII intact, no focal deficit' },
            { key: 'motorSensory', label: 'Motor / Sensory Exam', type: 'textarea', placeholder: 'e.g., Power 5/5 all limbs, normal sensation' },
            { key: 'reflexes', label: 'Reflexes', type: 'text', placeholder: 'e.g., DTRs 2+ bilaterally, plantar flexor' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Migraine without aura (G43.0)' },
        ]
    },
    {
        id: 'dentist', label: 'Dentist', icon: '🦷',
        fields: [
            { key: 'toothNumber', label: 'Tooth Number(s)', type: 'text', placeholder: 'e.g., 36, 46 (FDI notation)' },
            { key: 'painArea', label: 'Pain Area', type: 'text', placeholder: 'e.g., Upper left molar, lower right jaw, entire right side' },
            { key: 'cavityDetails', label: 'Cavity / Caries Details', type: 'textarea', placeholder: 'e.g., Deep caries 36, involving pulp' },
            { key: 'gumCondition', label: 'Gum Condition', type: 'textarea', placeholder: 'e.g., Mild generalized gingivitis, bleeding on probing' },
            { key: 'procedureDone', label: 'Procedure Performed', type: 'textarea', placeholder: 'e.g., Root canal treatment 36, access opening done' },
            { key: 'oralHygieneAdvice', label: 'Oral Hygiene Advice', type: 'textarea', placeholder: 'e.g., Brush twice daily, floss, avoid sugary drinks' },
            { key: 'nextAppointment', label: 'Next Appointment Plan', type: 'text', placeholder: 'e.g., Obturation of 36 in 1 week' },
        ]
    },
    {
        id: 'urologist', label: 'Urologist', icon: '🔵',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Burning micturition, frequency for 1 week' },
            { key: 'urineAnalysis', label: 'Urine Analysis', type: 'textarea', placeholder: 'e.g., Pus cells 15-20/HPF, no RBC, culture pending' },
            { key: 'psa', label: 'PSA Level (ng/mL)', type: 'text', placeholder: 'e.g., 2.4' },
            { key: 'renalFunction', label: 'Renal Function', type: 'text', placeholder: 'e.g., Creatinine 0.9 mg/dL, eGFR >60' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Acute uncomplicated cystitis' },
            { key: 'advice', label: 'Advice', type: 'textarea', placeholder: 'e.g., Increase fluid intake, avoid spicy food, recheck urine culture after treatment' },
        ]
    },
    {
        id: 'pulmonologist', label: 'Pulmonologist', icon: '🫁',
        fields: [
            { key: 'chiefComplaint', label: 'Chief Complaint', type: 'textarea', placeholder: 'e.g., Breathlessness on exertion, dry cough for 2 weeks' },
            { key: 'spo2', label: 'SpO2 (%)', type: 'text', placeholder: 'e.g., 94% on room air' },
            { key: 'respiratoryRate', label: 'Respiratory Rate (breaths/min)', type: 'text', placeholder: 'e.g., 22' },
            { key: 'peakFlow', label: 'PEFR (L/min)', type: 'text', placeholder: 'e.g., 320' },
            { key: 'auscultation', label: 'Auscultation Findings', type: 'textarea', placeholder: 'e.g., Bilateral wheeze, reduced air entry at right base' },
            { key: 'diagnosis', label: 'Diagnosis', type: 'textarea', placeholder: 'e.g., Bronchial asthma, moderate persistent' },
            { key: 'inhalerAdvice', label: 'Inhaler / Treatment Advice', type: 'textarea', placeholder: 'e.g., Salbutamol MDI 2 puffs PRN, ICS daily, spacer technique taught' },
        ]
    },
];

// --- QUICK FILL VALUES (common normal/reference values per field key) ---
const QUICK_FILL_VALUES = {
    temperature:       [{ label: 'Normal', value: '98.6°F' }, { label: 'Low Fever', value: '99-101°F' }, { label: 'High Fever', value: '>102°F' }],
    bloodPressure:     [{ label: 'Normal', value: '120/80 mmHg' }, { label: 'Elevated', value: '130-139/80-89 mmHg' }, { label: 'HTN Stage 1', value: '≥140/90 mmHg' }],
    pulse:             [{ label: 'Normal', value: '72 bpm' }, { label: 'Brady', value: '<60 bpm' }, { label: 'Tachy', value: '>100 bpm' }],
    spo2:              [{ label: 'Normal', value: '98-100%' }, { label: 'Mild Low', value: '94-97%' }, { label: 'Low', value: '<94%' }],
    heartRate:         [{ label: 'Normal', value: '72 bpm' }, { label: 'Brady', value: '<60 bpm' }, { label: 'Tachy', value: '>100 bpm' }],
    painScore:         [{ label: 'Mild', value: '2/10' }, { label: 'Moderate', value: '5/10' }, { label: 'Severe', value: '8/10' }],
    gcs:               [{ label: 'Normal', value: 'E4V5M6 = 15/15' }, { label: 'Mild', value: 'E3V4M5 = 12/15' }, { label: 'Moderate', value: 'E2V3M4 = 9/15' }],
    cholesterol:       [{ label: 'Normal', value: '<200 mg/dL' }, { label: 'Borderline', value: '200-239 mg/dL' }, { label: 'High', value: '≥240 mg/dL' }],
    lvef:              [{ label: 'Normal', value: '≥55%' }, { label: 'Mild Low', value: '40-54%' }, { label: 'Reduced', value: '<40%' }],
    rangeOfMotion:     [{ label: 'Full ROM', value: 'Full ROM, no restriction' }, { label: 'Mildly limited', value: 'Mildly restricted by pain' }, { label: 'Severely limited', value: 'Severely restricted' }],
    skinType:          [{ label: 'Type I', value: 'Type I (Very fair)' }, { label: 'Type III', value: 'Type III (Medium)' }, { label: 'Type IV', value: 'Type IV (Olive)' }, { label: 'Type VI', value: 'Type VI (Dark)' }],
    moodAffect:        [{ label: 'Normal', value: 'Euthymic, normal affect' }, { label: 'Depressed', value: 'Depressed mood, restricted affect' }, { label: 'Anxious', value: 'Anxious, labile affect' }],
    cognitiveFunction: [{ label: 'Intact', value: 'Alert, oriented x3, memory intact' }, { label: 'Mildly impaired', value: 'Mildly impaired attention' }],
    hearing:           [{ label: 'Normal', value: 'Rinne positive bilaterally, Weber central' }, { label: 'Abnormal', value: 'Rinne negative on left, Weber lateralises left' }],
    visionRight:       [{ label: '6/6', value: '6/6' }, { label: '6/9', value: '6/9' }, { label: '6/12', value: '6/12' }, { label: '6/18', value: '6/18' }, { label: '6/24', value: '6/24' }],
    visionLeft:        [{ label: '6/6', value: '6/6' }, { label: '6/9', value: '6/9' }, { label: '6/12', value: '6/12' }, { label: '6/18', value: '6/18' }, { label: '6/24', value: '6/24' }],
    iopRight:          [{ label: 'Normal', value: '14 mmHg' }, { label: 'Borderline', value: '22 mmHg' }, { label: 'High', value: '>22 mmHg' }],
    iopLeft:           [{ label: 'Normal', value: '14 mmHg' }, { label: 'Borderline', value: '22 mmHg' }, { label: 'High', value: '>22 mmHg' }],
    vaccinationStatus: [{ label: 'Up to date', value: 'Up to date for age' }, { label: 'Partial', value: 'Partially vaccinated' }, { label: 'Not vaccinated', value: 'Not vaccinated' }],
    pregnancyStatus:   [{ label: 'Not pregnant', value: 'Not pregnant' }, { label: 'G1P0', value: 'G1P0, currently pregnant' }, { label: 'G2P1L1', value: 'G2P1L1' }],
    psa:               [{ label: 'Normal', value: '<4 ng/mL' }, { label: 'Borderline', value: '4-10 ng/mL' }, { label: 'High', value: '>10 ng/mL' }],
    renalFunction:     [{ label: 'Normal', value: 'Creatinine 0.9 mg/dL, eGFR >60' }, { label: 'Mildly reduced', value: 'Creatinine 1.5 mg/dL, eGFR 45-59' }],
    peakFlow:          [{ label: '>80% (Normal)', value: '>80% predicted' }, { label: '60-79% (Moderate)', value: '60-79% predicted' }, { label: '<60% (Severe)', value: '<60% predicted' }],
    reflexes:          [{ label: 'Normal', value: 'DTRs 2+ bilaterally, plantar flexor' }, { label: 'Hyperreflexia', value: 'DTRs 3+ bilaterally, plantar extensor' }],
    gumCondition:      [{ label: 'Healthy', value: 'Healthy gums, no bleeding' }, { label: 'Gingivitis', value: 'Mild generalized gingivitis, BOP+' }, { label: 'Periodontitis', value: 'Moderate periodontitis, pocketing 4-5mm' }],
};

const STORAGE_KEY_PREFIX = 'tm_prescription_template_';

// --- Age Calculation Helper Function ---
const calculateAge = (dob) => {
    if (!dob) return 'N/A';
    try {
        const birthDate = new Date(dob);
        const today = new Date();
        if (isNaN(birthDate.getTime())) return 'N/A';
        let age = today.getFullYear() - birthDate.getFullYear();
        const monthDifference = today.getMonth() - birthDate.getMonth();
        if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) age--;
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
    patientSection: { marginBottom: 15, backgroundColor: '#f8fafc', borderRadius: 8, padding: 15, borderLeft: '4pt solid #10b981' },
    sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#065f46', marginBottom: 10, textTransform: 'uppercase' },
    patientInfoGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    infoItem: { width: '50%', marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
    label: { fontSize: 11, fontWeight: 'bold', color: '#374151', width: 80 },
    value: { fontSize: 11, color: '#1f2937', flex: 1 },
    // --- Clinical Findings Section (Specialty Fields) ---
    clinicalSection: { marginBottom: 15, backgroundColor: '#f0fdf4', borderRadius: 8, padding: 15, borderLeft: '4pt solid #059669' },
    clinicalSectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#065f46', marginBottom: 10, textTransform: 'uppercase' },
    clinicalRow: { flexDirection: 'row', marginBottom: 6, alignItems: 'flex-start', borderBottomWidth: 0.5, borderBottomColor: '#d1fae5', paddingBottom: 4 },
    clinicalLabel: { fontSize: 10, fontWeight: 'bold', color: '#065f46', width: 130, paddingRight: 8 },
    clinicalValue: { fontSize: 10, color: '#1f2937', flex: 1, lineHeight: 1.4 },
    // ---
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

// --- PDF Component ---
const PrescriptionPDF = ({ prescription, hospital, doctor, qrCodeImage }) => {
    const hospitalAddress = [hospital?.localaddress, hospital?.city, hospital?.state].filter(Boolean).join(', ');
    const footerText = `© ${new Date().getFullYear()} ${hospital?.Hospitalname || 'Hospital Name'} | This is a computer generated document.`;
    const signatureUrl = doctor?.data?.signature;
    const specialtyFields = prescription.specialtyFields || [];
    const templateLabel = prescription.templateLabel || '';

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

                {/* --- CLINICAL FINDINGS SECTION (Specialty Fields) --- */}
                {specialtyFields.length > 0 && (
                    <View style={styles.clinicalSection}>
                        <Text style={styles.clinicalSectionTitle}>
                            {templateLabel ? `Clinical Findings – ${templateLabel}` : 'Clinical Findings'}
                        </Text>
                        {specialtyFields.map((field, idx) => (
                            <View key={idx} style={styles.clinicalRow}>
                                <Text style={styles.clinicalLabel}>{field.label}:</Text>
                                <Text style={styles.clinicalValue}>{field.value}</Text>
                            </View>
                        ))}
                    </View>
                )}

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

    useEffect(() => {
        if (params?.patientEmail) setPatientEmail(decodeURIComponent(params.patientEmail));
    }, [params]);

    useEffect(() => {
        if (status === 'loading') return;
        const isAuthorized = session?.user?.role === 'admin' || session?.user?.role === 'doctor';
        if (!isAuthorized) router.push('/');
        else setAuthLoading(false);
    }, [session, status, router]);

    useEffect(() => {
        if (status === 'loading' || hospCodeLoading) return;
        if (!hospCode && status === 'authenticated') router.push('/hospitals');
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
                        if (patientJson?.customer) setPatientData(patientJson.customer);
                        else throw new Error('Patient not found or API response is invalid.');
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

    if (status === "loading" || authLoading || hospCodeLoading) return <Loader variant="fullpage" message="Loading..." submessage="Please wait" />;
    if (!hospCode) return null;
    if (loadingMessage) return <Loader variant="fullpage" message={loadingMessage} submessage="" />;
    if (status === "unauthenticated") return <div className="flex items-center justify-center h-screen bg-gray-100"><div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full text-center"><h2 className="text-2xl font-bold mb-4">Authentication Required</h2><p className="text-gray-600 mb-6">Please sign in to continue.</p><button className="bg-[#019863] text-white px-6 py-2 rounded-md">Sign In</button></div></div>;

    return (
        <div className="flex flex-col min-h-screen bg-gray-50">
            <main className="flex-grow container mx-auto px-0 sm:px-4 py-0 sm:py-8 max-w-5xl">
                {error && <div className="px-4 mt-4"><ErrorDisplay message={error} /></div>}
                <div className="bg-white sm:rounded-2xl shadow-sm sm:border border-gray-100 overflow-hidden min-h-screen sm:min-h-0">
                    <div className="p-4 md:p-6 bg-gray-50/30">
                        <h1 className="text-xl font-bold text-gray-800 mb-6 px-1">New Prescription</h1>
                        <NewPrescriptionTab
                            patientData={patientData}
                            doctor={doctor}
                            hospital={hospital}
                            allMedications={medications}
                            setIssuedPrescriptions={setIssuedPrescriptions}
                            patientEmail={patientEmail}
                            hospCode={hospCode}
                            doctorEmail={session?.user?.email}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
}

// --- TAB COMPONENTS ---
function NewPrescriptionTab({ patientData, doctor, hospital, allMedications, setIssuedPrescriptions, patientEmail, hospCode, doctorEmail }) {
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
    const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);

    // --- TEMPLATE STATE ---
    const [selectedTemplate, setSelectedTemplate] = useState(null); // full template object
    const [specialtyFields, setSpecialtyFields] = useState({}); // { fieldKey: value }

    // Load saved template from localStorage when doctor email is available
    useEffect(() => {
        if (!doctorEmail) return;
        try {
            const savedTemplateId = localStorage.getItem(`${STORAGE_KEY_PREFIX}${doctorEmail}`);
            if (savedTemplateId) {
                const found = SPECIALTY_TEMPLATES.find(t => t.id === savedTemplateId);
                if (found) setSelectedTemplate(found);
            }
        } catch (e) { /* localStorage might be unavailable */ }
    }, [doctorEmail]);

    // --- DRAFT STATE ---
    const isInitialMount = useRef(true);

    useEffect(() => {
        if (!patientEmail) return;
        const draftKey = `rx_draft_${patientEmail}`;
        const savedDraft = localStorage.getItem(draftKey);
        if (savedDraft) {
            try {
                const parsed = JSON.parse(savedDraft);
                if (parsed.selectedMeds) setSelectedMeds(parsed.selectedMeds);
                if (parsed.additionalNotes) setAdditionalNotes(parsed.additionalNotes);
                if (parsed.specialtyFields) setSpecialtyFields(parsed.specialtyFields);
            } catch (e) { console.error('Failed to parse draft', e); }
        }
        // Delay enabling the save effect to ensure state updates from loading have flushed
        setTimeout(() => {
            isInitialMount.current = false;
        }, 300);
    }, [patientEmail]);

    useEffect(() => {
        if (!patientEmail || isInitialMount.current) return;
        const draftKey = `rx_draft_${patientEmail}`;
        if (selectedMeds.length > 0 || additionalNotes || Object.keys(specialtyFields).length > 0) {
            localStorage.setItem(draftKey, JSON.stringify({ selectedMeds, additionalNotes, specialtyFields }));
        } else {
            localStorage.removeItem(draftKey);
        }
    }, [selectedMeds, additionalNotes, specialtyFields, patientEmail]);

    // Reset specialty fields when template changes
    const handleTemplateSelect = (template) => {
        setSelectedTemplate(template);
        setSpecialtyFields({});
        setShowTemplateDropdown(false);
        try {
            if (doctorEmail) {
                localStorage.setItem(`${STORAGE_KEY_PREFIX}${doctorEmail}`, template.id);
            }
        } catch (e) { /* ignore */ }
    };

    const handleClearTemplate = () => {
        setSelectedTemplate(null);
        setSpecialtyFields({});
        setShowTemplateDropdown(false);
        try {
            if (doctorEmail) localStorage.removeItem(`${STORAGE_KEY_PREFIX}${doctorEmail}`);
        } catch (e) { /* ignore */ }
    };

    const updateSpecialtyField = (key, value) => {
        setSpecialtyFields(prev => ({ ...prev, [key]: value }));
    };

    // Build specialty fields array for PDF (only filled fields)
    const buildSpecialtyFieldsForPdf = () => {
        if (!selectedTemplate) return [];
        return selectedTemplate.fields
            .filter(f => specialtyFields[f.key]?.trim())
            .map(f => ({ label: f.label, value: specialtyFields[f.key].trim() }));
    };

    const generateQRCodeDataURL = async (text) => {
        if (!text) { console.error("No text provided for QR code generation."); return null; }
        try {
            const opts = { errorCorrectionLevel: 'H', type: 'image/png', width: 80, margin: 1 };
            return await QRCode.toDataURL(text, opts);
        } catch (err) { console.error("Failed to generate QR code", err); return null; }
    };

    const addMedication = (med) => { if (selectedMeds.some(m => m.id === med.id)) return; const newMed = { ...med, selectedDosage: med.dosages[0], frequency: '1-0-1', duration: '7 days', instructions: 'Take after meals' }; setSelectedMeds(prev => [...prev, newMed]); setSearchTerm(''); };
    const updateSelectedMed = (id, field, value) => setSelectedMeds(p => p.map(m => m.id === id ? { ...m, [field]: value } : m));
    const removeMed = (id) => setSelectedMeds(prev => prev.filter(med => med.id !== id));
    const filteredMeds = searchTerm.trim() === '' ? [] : allMedications.filter(med => med.name?.toLowerCase().includes(searchTerm.toLowerCase()));

    const generateAndUploadPdf = async () => {
        setFormError('');
        if (!hospital || !patientData?._id) {
            setFormError("Hospital data and patient ID are required."); return;
        }
        setGeneratingPdf(true);
        try {
            const calculatedAge = calculateAge(patientData?.dob);
            const pdfSpecialtyFields = buildSpecialtyFieldsForPdf();
            const prescriptionData = {
                id: 'RX-' + Math.floor(10000 + Math.random() * 90000),
                date: new Date().toLocaleDateString(),
                name: patientData?.name,
                age: calculatedAge,
                gender: patientData?.gender,
                doctorName: doctor?.data?.name,
                medications: selectedMeds,
                additionalNotes,
                specialtyFields: pdfSpecialtyFields,
                templateLabel: selectedTemplate?.label || '',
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
            } catch (twilioErr) { console.error("Failed to trigger WhatsApp message:", twilioErr); }
            // ---------------------------------------------

            prescriptionData.pdfUrl = pdfUrlFromCloudinary;
            setIssuedPrescriptions(prev => [prescriptionData, ...prev]);
            setCurrentPrescription(prescriptionData);
            setShowPdfModal(true);
            setSelectedMeds([]);
            setAdditionalNotes('');
            setSpecialtyFields({});
            localStorage.removeItem(`rx_draft_${patientEmail}`);
        } catch (error) {
            console.error("Error issuing prescription:", error);
            setFormError(error.message || "An unexpected error occurred.");
        } finally {
            setGeneratingPdf(false);
        }
    };

    const handlePreviewPdf = async () => {
        if (!hospital || !patientData?._id) {
            setFormError("Hospital data and patient ID are required to preview."); return;
        }
        setIsPreviewing(true);
        setShowDebugModal(true);
        try {
            const calculatedAge = calculateAge(patientData?.dob);
            const pdfSpecialtyFields = buildSpecialtyFieldsForPdf();
            const prescriptionData = {
                id: 'PREVIEW',
                date: new Date().toLocaleDateString(),
                name: patientData?.name,
                age: calculatedAge,
                gender: patientData?.gender,
                doctorName: doctor?.data?.name,
                medications: selectedMeds,
                additionalNotes,
                specialtyFields: pdfSpecialtyFields,
                templateLabel: selectedTemplate?.label || '',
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
        if (!pdfUrl) { alert("Error: PDF URL not found."); return; }
        const newWindow = window.open(pdfUrl, '_blank');
        if (!newWindow) alert("Could not open new tab. Please disable your pop-up blocker and try again.");
    };

    return (
        <div>
            {showPdfModal && <PdfPreviewModal currentPrescription={currentPrescription} onClose={() => setShowPdfModal(false)} onView={handleAccessPdf} onDownload={handleAccessPdf} />}
            {showDebugModal && <DebugPdfPreviewModal pdfUrl={previewPdfUrl} onClose={handleClosePreview} isGenerating={isPreviewing} />}

            {/* ---- SPECIALTY TEMPLATE SELECTOR ---- */}
            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-xl mb-5 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                    <Stethoscope size={18} className="text-[#019863]" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500">Prescription Template</h2>
                    {selectedTemplate && (
                        <button onClick={handleClearTemplate} className="ml-auto text-xs text-red-400 hover:text-red-600 flex items-center gap-1 transition-colors">
                            <X size={13} /> Clear
                        </button>
                    )}
                </div>
                <div className="relative">
                    <button
                        onClick={() => setShowTemplateDropdown(prev => !prev)}
                        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-800 hover:border-[#019863] focus:ring-2 focus:ring-[#019863] focus:border-transparent transition-all outline-none"
                    >
                        <span className="flex items-center gap-2">
                            {selectedTemplate
                                ? <><span className="text-lg leading-none">{selectedTemplate.icon}</span> {selectedTemplate.label}</>
                                : <span className="text-gray-400">Select doctor specialty...</span>
                            }
                        </span>
                        <ChevronDown size={18} className={`text-gray-400 transition-transform duration-200 ${showTemplateDropdown ? 'rotate-180' : ''}`} />
                    </button>

                    {showTemplateDropdown && (
                        <div className="absolute z-30 left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-xl max-h-72 overflow-y-auto divide-y divide-gray-50">
                            {SPECIALTY_TEMPLATES.map(template => (
                                <div
                                    key={template.id}
                                    onClick={() => handleTemplateSelect(template)}
                                    className={`p-3.5 flex items-center gap-3 cursor-pointer transition-colors hover:bg-emerald-50 ${selectedTemplate?.id === template.id ? 'bg-emerald-50 border-l-4 border-[#019863]' : ''}`}
                                >
                                    <span className="text-xl leading-none">{template.icon}</span>
                                    <div>
                                        <p className="font-semibold text-gray-800 text-sm">{template.label}</p>
                                        <p className="text-xs text-gray-400 mt-0.5">{template.fields.length} clinical fields</p>
                                    </div>
                                    {selectedTemplate?.id === template.id && <span className="ml-auto text-[#019863] text-xs font-bold">Selected</span>}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ---- SPECIALTY FIELDS FORM ---- */}
            {selectedTemplate && (
                <div className="bg-white border border-emerald-100 p-5 sm:p-6 rounded-2xl mb-6 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between mb-5">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-2.5 border-b border-emerald-50 pb-2 w-full">
                            <span className="bg-emerald-50 p-1.5 rounded-lg text-lg leading-none">{selectedTemplate.icon}</span>
                            {selectedTemplate.label} — Clinical Findings
                        </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
                        {selectedTemplate.fields.map(field => {
                            const quickOptions = QUICK_FILL_VALUES[field.key];
                            const isFilled = !!(specialtyFields[field.key]?.trim());
                            return (
                                <div key={field.key} className={field.type === 'textarea' ? 'col-span-1 sm:col-span-2' : 'col-span-1'}>
                                    <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1.5 transition-colors ${
                                        isFilled ? 'text-emerald-700' : 'text-emerald-600/70'
                                    }`}>
                                        {field.label}
                                        {isFilled && <span className="ml-1.5 text-[#019863]">✓</span>}
                                    </label>
                                    {field.type === 'textarea' ? (
                                        <textarea
                                            rows={2}
                                            value={specialtyFields[field.key] || ''}
                                            onChange={e => updateSpecialtyField(field.key, e.target.value)}
                                            placeholder={field.placeholder}
                                            className="w-full p-2.5 bg-white border border-emerald-200 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:ring-2 focus:ring-[#019863] focus:border-transparent outline-none transition-all resize-none"
                                        />
                                    ) : (
                                        <input
                                            type="text"
                                            value={specialtyFields[field.key] || ''}
                                            onChange={e => updateSpecialtyField(field.key, e.target.value)}
                                            placeholder={field.placeholder}
                                            className="w-full p-2.5 bg-white border border-emerald-200 rounded-lg text-sm text-gray-800 placeholder-gray-400 focus:ring-2 focus:ring-[#019863] focus:border-transparent outline-none transition-all"
                                        />
                                    )}
                                    {quickOptions && (
                                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                                            {quickOptions.map(opt => (
                                                <button
                                                    key={opt.label}
                                                    type="button"
                                                    onClick={() => updateSpecialtyField(field.key, opt.value)}
                                                    className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold transition-all ${
                                                        specialtyFields[field.key] === opt.value
                                                            ? 'bg-[#019863] text-white border-[#019863]'
                                                            : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ---- ADD MEDICINES TO HOSPITAL CTA ---- */}
            <div className="mb-4">
                <Link href="/setting" className="w-full px-6 py-3 bg-[#019863] text-white font-bold rounded-xl flex items-center justify-center hover:bg-emerald-700 active:bg-emerald-800 transition-all shadow-md hover:shadow-lg text-sm sm:text-base uppercase tracking-wider gap-2">
                    <Plus size={18} /> Add Medicines to your hospital
                </Link>
            </div>

            {/* ---- MEDICATION SEARCH ---- */}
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
                                <div className="bg-emerald-100 p-1.5 rounded-full text-[#019863]"><Plus size={18} /></div>
                            </div>
                        )) : (
                            <div className="p-6 text-center text-gray-500 font-medium">No medications found.</div>
                        )}
                    </div>
                )}
            </div>

            {/* ---- SELECTED MEDICATIONS ---- */}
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
                            <div className="col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Dosage</label>
                                <input type="text" list={`dosage-options-${med.id}`} value={med.selectedDosage} onChange={(e) => updateSelectedMed(med.id, 'selectedDosage', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" placeholder="e.g. 250mg" />
                                <datalist id={`dosage-options-${med.id}`}>{med.dosages.map(d => <option key={d} value={d} />)}</datalist>
                            </div>
                            <div className="col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Frequency</label>
                                <input type="text" value={med.frequency} onChange={(e) => updateSelectedMed(med.id, 'frequency', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" />
                            </div>
                            <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Duration</label>
                                <input type="text" value={med.duration} onChange={(e) => updateSelectedMed(med.id, 'duration', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" />
                            </div>
                            <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1">Instructions</label>
                                <input type="text" value={med.instructions} onChange={(e) => updateSelectedMed(med.id, 'instructions', e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent outline-none transition-all" />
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

            {/* ---- ADDITIONAL NOTES ---- */}
            <div className="bg-white border border-gray-200 p-4 sm:p-5 rounded-xl mb-6 shadow-sm">
                <h2 className="text-sm font-bold uppercase tracking-wider mb-3 text-gray-500">Additional Notes</h2>
                <textarea className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl h-24 text-sm font-medium text-gray-800 focus:ring-2 focus:ring-[#019863] focus:bg-white focus:border-transparent transition-all outline-none resize-none" placeholder="e.g., Follow up in 2 weeks..." value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)}></textarea>
            </div>

            {formError && <ErrorDisplay message={formError} />}

            <div className="flex flex-col sm:flex-row sm:justify-end gap-3 mt-8 pb-4">
                <button onClick={handlePreviewPdf} disabled={isPreviewing} className="w-full sm:w-auto px-5 py-3.5 border-2 border-[#019863] text-[#019863] font-bold rounded-xl flex items-center justify-center hover:bg-emerald-50 active:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed transition-all">
                    {isPreviewing ? <Loader variant="button" className="mr-2" /> : <Eye size={18} className="mr-2" />}
                    {isPreviewing ? 'Generating...' : 'Preview PDF'}
                </button>

                <button onClick={generateAndUploadPdf} disabled={generatingPdf || isPreviewing} className="w-full sm:w-auto px-6 py-3.5 bg-[#019863] text-white font-bold rounded-xl flex items-center justify-center hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg">
                    {generatingPdf ? <Loader variant="button" className="mr-2" /> : <Send size={18} className="mr-2" />}
                    {generatingPdf ? 'Processing...' : 'Issue Prescription'}
                </button>
            </div>
        </div>
    );
}
