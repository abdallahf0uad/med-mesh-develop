import { format } from 'date-fns'; // Install date-fns for date formatting
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import React, { useEffect, useState, useCallback } from 'react';
import {
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Alert
} from 'react-native';
import { useNearbyConnection } from '../../context/NearbyConnectionContext';
import { PouchPatientRepository, PouchMedicalRecordRepository } from '../../src/database/repositories';
import { PatientDocument, MedicalRecordDocument } from '../../src/database/types/pouchdb';
import { formatFullName } from '../../src/utils/nameUtils';

// Fallback hook for web platforms
const useNearbyConnectionFallback = () => {
  return { hasSynced: false };
};

export default function PatientDetails() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const patientId = params.id;

  // Use fallback hook on web platforms to avoid provider errors
  const { hasSynced } = Platform.OS === 'web' ? useNearbyConnectionFallback() : useNearbyConnection();
  const [showAddRecord, setShowAddRecord] = useState(false); // State to toggle the mini-page
  const [recordText, setRecordText] = useState('');
  const [searchText, setSearchText] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'synced' | 'local' | 'recent'>('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'>('date-desc');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{
    recordId: string;
    recordTitle: string;
    matches: Array<{ text: string; keyword: string }>;
  }>>([]);

  // UI record type for display
  interface UIRecord {
    id: string;
    title: string;
    text: string;
    fullText: string;
    sender: 'patient' | 'doctor';
    synced: boolean;
    time: string;
    date: string;
    keywords: string[];
  }

  // Database state
  const [patient, setPatient] = useState<PatientDocument | null>(null);
  const [records, setRecords] = useState<UIRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load patient data and records when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (patientId) {
        loadPatientData();
      }
    }, [patientId])
  );

  const loadPatientData = async () => {
    try {
      console.log('[PATIENT-DETAILS DEBUG] Loading patient data with patientId:', patientId);
      console.log('[PATIENT-DETAILS DEBUG] patientId type:', typeof patientId);

      const patientRepo = new PouchPatientRepository();
      const recordRepo = new PouchMedicalRecordRepository();

      // Load patient data
      const patientData = await patientRepo.getPatient(patientId);
      if (patientData) {
        setPatient(patientData);

        // Load patient's medical records
        console.log('[PATIENT-DETAILS DEBUG] About to call getRecordsByPatient with patientId:', patientId);
        const patientRecords = await recordRepo.getRecordsByPatient(patientId);
        const uiRecords = convertRecordsToUIFormat(patientRecords);
        console.log('[PATIENT-DETAILS DEBUG] Setting records:', uiRecords.length);
        setRecords(uiRecords);
      } else {
        Alert.alert('Error', 'Patient not found');
        router.back();
      }
    } catch (error) {
      console.error('Error loading patient data:', error);
      Alert.alert('Error', 'Failed to load patient data');
    } finally {
      setIsLoading(false);
    }
  };

  // Convert database records to UI format
  const convertRecordsToUIFormat = (dbRecords: MedicalRecordDocument[]): UIRecord[] => {
    return dbRecords.map(record => ({
      id: record._id,
      title: record.content.title,
      text: record.content.description.length > 150 ? record.content.description.substring(0, 150) + '...' : record.content.description,
      fullText: record.content.description,
      sender: record.author.type,
      synced: true, // We'll assume synced for now, but this could be based on some sync status
      time: format(new Date(record.createdAt), 'hh:mm a'),
      date: format(new Date(record.createdAt), 'yyyy-MM-dd'),
      keywords: record.content.description.toLowerCase().split(' ').filter((word, index, arr) =>
        word.length > 3 && arr.indexOf(word) === index
      ).slice(0, 10),
    }));
  };

  const [mockRecords, setMockRecords] = useState([
    {
      id: '1',
      title: 'Blood Test Results',
      text: 'Complete Blood Count (CBC) with Differential. Specimen: Venous Blood collected from Left Antecubital Fossa. Collection Date: July 20, 2025, 08:15 AM. Report Date: July 20, 2025, 10:30 AM. Ordering Physician: Dr. Sarah Johnson, MD. Laboratory: City General Hospital Clinical Laboratory. Results: Hemoglobin: 14.2 g/dL (Normal: 12.0-15.5), Hematocrit: 42.1% (Normal: 36.0-45.0), Red Blood Cell Count: 4.8 million/μL (Normal: 4.2-5.4), Mean Corpuscular Volume (MCV): 88 fL (Normal: 80-100), White Blood Cells: 7,200/μL (Normal: 4,500-11,000), Neutrophils: 60%, Lymphocytes: 30%, Monocytes: 7%, Eosinophils: 2%, Basophils: 1%, Platelets: 285,000/μL (Normal: 150,000-450,000), Glucose (Fasting): 92 mg/dL (Normal: 70-100), Total Cholesterol: 185 mg/dL (Normal: <200), LDL: 110 mg/dL, HDL: 55 mg/dL, Triglycerides: 100 mg/dL. Liver Function: ALT: 28 U/L, AST: 24 U/L, Alkaline Phosphatase: 72 U/L. Kidney Function: BUN: 15 mg/dL, Creatinine: 1.0 mg/dL. Electrolytes: Sodium: 140 mEq/L, Potassium: 4.2 mEq/L, Chloride: 102 mEq/L. Thyroid: TSH: 2.1 mIU/L. All values within normal limits indicating excellent overall health...',
      fullText: `BLOOD TEST RESULTS
Date: July 20, 2025
Patient: Abdullah Mustafa
ID: PAT-098765
Ordering Physician: Dr. Sarah Johnson, MD
Laboratory: City General Hospital Laboratory
Accession Number: LAB-2025-078945

Complete Blood Count (CBC) with Differential
Specimen: Venous Blood
Collection Date: July 20, 2025, 08:15 AM
Collection Site: Left Antecubital Fossa
Report Date: July 20, 2025, 10:30 AM
Performing Laboratory: City General Hospital Clinical Laboratory

COMPLETE BLOOD COUNT RESULTS:
Hemoglobin: 14.2 g/dL (Normal: 12.0-15.5)
Hematocrit: 42.1% (Normal: 36.0-45.0)
Red Blood Cell Count: 4.8 million/μL (Normal: 4.2-5.4)
Mean Corpuscular Volume (MCV): 88 fL (Normal: 80-100)
Mean Corpuscular Hemoglobin (MCH): 29.6 pg (Normal: 27-33)
Mean Corpuscular Hemoglobin Concentration (MCHC): 33.7 g/dL (Normal: 32-36)
Red Cell Distribution Width (RDW): 13.2% (Normal: 11.5-14.5)

WHITE BLOOD CELL COUNT AND DIFFERENTIAL:
Total White Blood Cells: 7,200/μL (Normal: 4,500-11,000)
Neutrophils: 4,320/μL - 60% (Normal: 40-70%)
Lymphocytes: 2,160/μL - 30% (Normal: 20-40%)
Monocytes: 504/μL - 7% (Normal: 2-10%)
Eosinophils: 144/μL - 2% (Normal: 1-4%)
Basophils: 72/μL - 1% (Normal: 0-2%)

PLATELET COUNT:
Platelets: 285,000/μL (Normal: 150,000-450,000)
Mean Platelet Volume (MPV): 9.8 fL (Normal: 7.5-11.5)

METABOLIC PANEL:
Glucose (Fasting): 92 mg/dL (Normal: 70-100)
Blood Urea Nitrogen (BUN): 15 mg/dL (Normal: 7-20)
Creatinine: 1.0 mg/dL (Normal: 0.7-1.3)
BUN/Creatinine Ratio: 15 (Normal: 10-20)
Sodium: 140 mEq/L (Normal: 136-145)
Potassium: 4.2 mEq/L (Normal: 3.5-5.0)
Chloride: 102 mEq/L (Normal: 98-107)
Carbon Dioxide: 25 mEq/L (Normal: 23-29)
Calcium: 9.5 mg/dL (Normal: 8.5-10.5)

LIPID PANEL:
Total Cholesterol: 185 mg/dL (Normal: <200)
LDL Cholesterol: 110 mg/dL (Normal: <130)
HDL Cholesterol: 55 mg/dL (Normal: >40)
Triglycerides: 100 mg/dL (Normal: <150)
Cholesterol/HDL Ratio: 3.4 (Normal: <5.0)

LIVER FUNCTION TESTS:
Alanine Aminotransferase (ALT): 28 U/L (Normal: 7-56)
Aspartate Aminotransferase (AST): 24 U/L (Normal: 10-40)
Alkaline Phosphatase: 72 U/L (Normal: 44-147)
Total Bilirubin: 0.8 mg/dL (Normal: 0.3-1.2)
Albumin: 4.5 g/dL (Normal: 3.5-5.5)
Total Protein: 7.2 g/dL (Normal: 6.0-8.3)

THYROID FUNCTION:
Thyroid Stimulating Hormone (TSH): 2.1 mIU/L (Normal: 0.4-4.0)

INTERPRETATION:
All values within normal limits. Patient shows excellent blood health markers with no signs of infection, anemia, or other blood disorders. The complete blood count demonstrates normal red blood cell production and morphology. White blood cell differential is within normal ranges with no evidence of infection or immune system abnormalities. Platelet count is adequate for normal clotting function. Metabolic panel shows excellent kidney function with normal electrolyte balance. Lipid profile is optimal with good cholesterol ratios, indicating low cardiovascular risk. Liver function tests are normal, suggesting healthy hepatic function. Thyroid function is within normal range. Patient should continue current health regimen including balanced diet, regular exercise, and adequate hydration. Recommend follow-up blood work in 12 months for routine monitoring.`,
      sender: 'self',
      synced: true,
      time: '10:30 AM',
      date: '2025-07-20',
      keywords: ['blood', 'test', 'cbc', 'hemoglobin', 'results'],
    },
    {
      id: '2',
      title: 'X-Ray Report',
      text: 'Chest X-Ray (PA and Lateral Views). Patient: Abdullah Mustafa, Age 40, Male. Date: July 19, 2025. Radiologist: Dr. Michael Chen, MD. Facility: City General Hospital Radiology Department. Clinical Indication: Routine annual physical examination, no acute symptoms. Technique: Digital radiography, 120 kVp, excellent image quality, adequate inspiration, no motion artifact. Comparison: Previous chest X-ray from July 18, 2024 available. Detailed Findings - Lungs: Well expanded and clear bilaterally, no focal consolidation, infiltrate, mass, or nodule identified, no pneumothorax or pleural effusion, normal vascular markings, sharp costophrenic angles, smooth hemidiaphragms, trachea midline, main bronchi patent. Heart: Normal cardiac silhouette, cardiothoracic ratio 0.45, no cardiomegaly, aortic arch normal, no mediastinal widening, hilar structures symmetric. Bones: Intact osseous structures, no fractures, no lytic or blastic lesions, ribs and clavicles unremarkable, vertebral bodies normal height and alignment, minimal age-appropriate degenerative changes. Soft Tissues: Unremarkable chest wall, no subcutaneous emphysema, axillary regions clear. Impression: Normal chest X-ray, no acute cardiopulmonary disease, stable compared to prior study...',
      fullText: `CHEST X-RAY REPORT
Date: July 19, 2025
Patient: Abdullah Mustafa
Patient ID: PAT-098765
Date of Birth: March 15, 1985
Age: 40 years
Gender: Male
Ordering Physician: Dr. Sarah Johnson, MD
Radiologist: Dr. Michael Chen, MD, Board Certified Radiologist
Facility: City General Hospital Radiology Department
Accession Number: RAD-2025-045678

CLINICAL INDICATION:
Routine annual physical examination. No acute symptoms. Patient reports no chest pain, shortness of breath, or cough. Non-smoker. No history of respiratory disease.

EXAMINATION:
Study Type: Chest X-Ray (PA and Lateral Views)
Technique: Digital radiography
Views Obtained: Posteroanterior (PA) and Left Lateral
Exposure: 120 kVp, 3.2 mAs
Image Quality: Excellent, adequate inspiration, no motion artifact
Contrast: None administered
Comparison: Previous chest X-ray from July 18, 2024 available for comparison

DETAILED FINDINGS:

LUNGS AND AIRWAYS:
The lungs are well expanded and clear bilaterally. No focal consolidation, infiltrate, mass, or nodule is identified. No evidence of pneumothorax or pleural effusion. The lung parenchyma demonstrates normal vascular markings throughout all lung fields. No interstitial thickening or ground-glass opacities. The costophrenic angles are sharp bilaterally. The hemidiaphragms are smooth and well-defined. Trachea is midline without deviation. Main bronchi are patent and unremarkable.

HEART AND MEDIASTINUM:
The cardiac silhouette is normal in size and configuration. Cardiothoracic ratio is within normal limits at approximately 0.45. No cardiomegaly. The aortic arch is normal in caliber and contour. The superior mediastinum is unremarkable. No mediastinal widening or lymphadenopathy. The hilar structures are symmetric and normal in appearance. No hilar enlargement or mass.

OSSEOUS STRUCTURES:
The visualized osseous structures are intact. No acute fractures, lytic or blastic lesions identified. The ribs, clavicles, and scapulae are unremarkable. Vertebral bodies demonstrate normal height and alignment. No compression fractures. Degenerative changes are minimal and age-appropriate. The sternum is intact.

SOFT TISSUES:
The soft tissues of the chest wall are unremarkable. No subcutaneous emphysema. The axillary regions are clear. No suspicious soft tissue masses or calcifications.

UPPER ABDOMEN:
Limited visualization of the upper abdomen shows no gross abnormalities. The liver edge appears normal. No free air under the diaphragm.

COMPARISON WITH PREVIOUS STUDY:
Compared to the previous examination dated July 18, 2024, there has been no significant interval change. The lungs remain clear. Cardiac size is stable. No new findings.

IMPRESSION:
1. Normal chest X-ray examination.
2. Clear bilateral lung fields with no evidence of acute cardiopulmonary disease.
3. No consolidation, infiltrate, mass, or pneumothorax.
4. Normal cardiac silhouette and mediastinal contours.
5. No acute osseous abnormalities or fractures.
6. Stable appearance compared to prior study.

RECOMMENDATIONS:
No further imaging is indicated at this time based on these findings. Continue routine annual screening as clinically appropriate. Patient may resume normal activities without restrictions related to this examination.

Report electronically signed by:
Dr. Michael Chen, MD
Board Certified Radiologist
Date: July 19, 2025, 11:00 AM`,
      sender: 'self',
      synced: false,
      time: '11:00 AM',
      date: '2025-07-19',
      keywords: ['xray', 'x-ray', 'chest', 'radiography', 'lungs'],
    },
    {
      id: '3',
      title: 'Annual Physical Examination',
      text: 'Annual Physical Examination. Patient: Abdullah Mustafa, 40-year-old male. Date: July 18, 2025, 09:15 AM. Physician: Dr. Sarah Johnson, MD, Internal Medicine. Chief Complaint: Routine annual checkup, no acute concerns. History: Patient reports feeling well, no new health issues, maintains active lifestyle with regular exercise 4-5 times weekly, balanced diet, good sleep 7-8 hours nightly, non-smoker, occasional alcohol use. Past Medical History: No chronic conditions, no previous hospitalizations. Medications: Vitamin D3 2000 IU daily. Allergies: NKDA. Family History: Father age 68 with controlled hypertension, mother age 65 healthy. Social: Software engineer, married, two children, manages stress well. Vital Signs: Blood Pressure 120/80 mmHg seated right arm, Heart Rate 72 bpm regular, Respiratory Rate 16 breaths/min, Temperature 98.6°F oral, Oxygen Saturation 98% room air, Height 5\'10", Weight 175 lbs, BMI 25.1, Waist 34 inches. Physical Exam: General - well-developed, well-nourished, no acute distress, alert and oriented. HEENT - normocephalic, PERRLA, TMs intact, oropharynx clear. Neck - supple, no lymphadenopathy, thyroid normal. Cardiovascular - regular rate and rhythm, no murmurs. Respiratory - lungs clear bilaterally. Abdomen - soft, non-tender, no organomegaly. Musculoskeletal - full ROM, strength 5/5. Neurological - cranial nerves intact, reflexes 2+. Skin - warm, dry, intact. Assessment: Excellent overall health, all systems normal. Plan: Continue healthy lifestyle with regular exercise and balanced diet, annual flu vaccination recommended, follow-up in 12 months, recent labs and imaging reviewed and normal...',
      fullText: `ANNUAL PHYSICAL EXAMINATION
Date: July 18, 2025
Patient: Abdullah Mustafa
Patient ID: PAT-098765
Date of Birth: March 15, 1985
Age: 40 years
Gender: Male
Examining Physician: Dr. Sarah Johnson, MD, Internal Medicine
Visit Time: 09:15 AM
Location: City General Hospital, Primary Care Clinic

CHIEF COMPLAINT:
Routine annual physical examination. Patient presents for preventive health maintenance and wellness check. No acute complaints or concerns at this time.

HISTORY OF PRESENT ILLNESS:
Patient is a 40-year-old male who presents for his annual comprehensive physical examination. He reports feeling well overall with no new health concerns since his last visit. He denies any chest pain, shortness of breath, palpitations, dizziness, or syncope. No headaches, vision changes, or neurological symptoms. No abdominal pain, nausea, vomiting, or changes in bowel habits. No urinary symptoms or changes in urination patterns. No joint pain, muscle weakness, or mobility issues. Patient maintains an active lifestyle with regular exercise and reports good energy levels throughout the day.

PAST MEDICAL HISTORY:
No significant past medical history. No chronic conditions. No previous hospitalizations or surgeries. No history of diabetes, hypertension, heart disease, or cancer.

MEDICATIONS:
Vitamin D3 2000 IU daily (started July 17, 2025)
No other prescription or over-the-counter medications

ALLERGIES:
No known drug allergies (NKDA)
No food allergies
No environmental allergies

FAMILY HISTORY:
Father: Alive, age 68, history of hypertension, well-controlled
Mother: Alive, age 65, healthy, no significant medical conditions
Siblings: One brother, age 38, healthy
No family history of heart disease, diabetes, cancer, or genetic disorders

SOCIAL HISTORY:
Occupation: Software Engineer, primarily desk work
Marital Status: Married
Children: Two children, ages 8 and 5
Tobacco: Never smoker
Alcohol: Occasional social drinking, 1-2 drinks per week
Recreational Drugs: Denies
Exercise: Regular exercise routine, 4-5 times per week including cardio and strength training
Diet: Balanced diet with emphasis on whole foods, fruits, and vegetables
Sleep: 7-8 hours per night, good sleep quality
Stress Level: Moderate, manages well with exercise and family time

REVIEW OF SYSTEMS:
Constitutional: No fever, chills, night sweats, or unintentional weight changes
HEENT: No headaches, vision changes, hearing loss, or sinus problems
Cardiovascular: No chest pain, palpitations, or edema
Respiratory: No cough, shortness of breath, or wheezing
Gastrointestinal: No abdominal pain, nausea, vomiting, diarrhea, or constipation
Genitourinary: No dysuria, frequency, or hematuria
Musculoskeletal: No joint pain, stiffness, or muscle weakness
Neurological: No dizziness, numbness, tingling, or weakness
Psychiatric: No depression, anxiety, or mood changes
Skin: No rashes, lesions, or changes in moles
Endocrine: No heat or cold intolerance, excessive thirst, or polyuria

VITAL SIGNS:
Blood Pressure: 120/80 mmHg (Normal, taken seated, right arm)
Heart Rate: 72 beats per minute (Regular rhythm)
Respiratory Rate: 16 breaths per minute
Temperature: 98.6°F (37.0°C) oral
Oxygen Saturation: 98% on room air
Height: 5'10" (178 cm)
Weight: 175 lbs (79.4 kg)
Body Mass Index (BMI): 25.1 (Normal weight range)
Waist Circumference: 34 inches

PHYSICAL EXAMINATION:

General Appearance: Well-developed, well-nourished male in no acute distress. Alert and oriented x3. Appears stated age. Good hygiene and grooming.

HEENT:
Head: Normocephalic, atraumatic. No scalp lesions.
Eyes: Pupils equal, round, reactive to light and accommodation (PERRLA). Extraocular movements intact. Conjunctivae clear. Sclera anicteric. No discharge.
Ears: Tympanic membranes intact bilaterally. No erythema or effusion. Hearing grossly intact.
Nose: Nasal mucosa pink and moist. No discharge. Septum midline.
Throat: Oropharynx clear. No erythema or exudate. Tonsils not enlarged. Dentition good.

Neck: Supple. No lymphadenopathy. Thyroid non-palpable, no nodules or enlargement. No jugular venous distension. Carotid pulses 2+ bilaterally without bruits.

Cardiovascular: Regular rate and rhythm. S1 and S2 normal. No murmurs, rubs, or gallops. Point of maximal impulse non-displaced. No heaves or thrills. Peripheral pulses 2+ and symmetric in all extremities.

Respiratory: Lungs clear to auscultation bilaterally. No wheezes, rales, or rhonchi. Respiratory effort normal. No use of accessory muscles. Chest expansion symmetric.

Abdomen: Soft, non-tender, non-distended. Bowel sounds present and normal in all four quadrants. No hepatosplenomegaly. No masses or hernias palpated. No rebound or guarding.

Musculoskeletal: Full range of motion in all joints. No joint swelling, erythema, or tenderness. Muscle strength 5/5 in all extremities. Gait normal and steady.

Neurological: Alert and oriented to person, place, and time. Cranial nerves II-XII grossly intact. Motor strength 5/5 throughout. Sensation intact to light touch. Deep tendon reflexes 2+ and symmetric. Coordination intact. Romberg test negative.

Skin: Warm, dry, and intact. No rashes, lesions, or suspicious moles. Good turgor. No cyanosis or pallor.

Psychiatric: Mood and affect appropriate. Thought process logical and goal-directed. No signs of depression or anxiety.

ASSESSMENT:
40-year-old male presenting for annual physical examination. Patient appears in excellent overall health with no acute concerns. All systems reviewed and found to be within normal limits. Vital signs are optimal. Physical examination reveals no abnormalities. Patient maintains healthy lifestyle with regular exercise, balanced diet, and good sleep hygiene. No significant changes from previous examination one year ago. Preventive health measures are up to date.

PLAN:
1. Continue current healthy lifestyle practices including regular exercise (4-5 times per week), balanced diet rich in fruits and vegetables, and adequate sleep (7-8 hours nightly).

2. Maintain current medication regimen: Vitamin D3 2000 IU daily. Will reassess vitamin D levels with blood work in 3 months.

3. Preventive Care:
   - Annual influenza vaccination recommended for upcoming flu season
   - Tetanus booster up to date (last received 2020)
   - Colorectal cancer screening to begin at age 45 (in 5 years)
   - Continue annual physical examinations

4. Laboratory Studies: Recent blood work from July 20, 2025 reviewed - all values within normal limits. Next routine blood work in 12 months.

5. Imaging: Recent chest X-ray from July 19, 2025 reviewed - normal findings.

6. Health Maintenance:
   - Continue stress management through exercise and family activities
   - Maintain healthy weight (current BMI 25.1)
   - Stay hydrated with adequate water intake
   - Limit alcohol consumption to current moderate levels
   - Continue tobacco avoidance

7. Follow-up: Schedule next annual physical examination in 12 months (July 2026). Patient instructed to call or schedule appointment sooner if any new symptoms or concerns arise.

8. Patient Education: Discussed importance of maintaining regular exercise routine, balanced nutrition, adequate sleep, and stress management. Reviewed warning signs of cardiovascular disease and when to seek immediate medical attention. Patient verbalized understanding of all recommendations.

Patient counseled on all findings and plan of care. All questions answered. Patient agrees with assessment and plan.

Time spent with patient: 45 minutes
Documentation completed: July 18, 2025, 10:00 AM

Electronically signed by:
Dr. Sarah Johnson, MD
Board Certified Internal Medicine`,
      sender: 'self',
      synced: true,
      time: '09:15 AM',
      date: '2025-07-18',
      keywords: ['annual', 'checkup', 'physical', 'examination', 'vitals', 'exercise'],
    },
    {
      id: '4',
      title: 'Prescription - Vitamin D',
      text: 'Prescription and Medication Guide. Date: July 17, 2025, 2:45 PM. Patient: Abdullah Mustafa, ID: PAT-098765, Age 40, Male. Prescribing Physician: Dr. Sarah Johnson, MD, License MD-CA-123456. Facility: City General Hospital Primary Care Clinic. Medication: Vitamin D3 (Cholecalciferol), Generic acceptable. Strength: 2000 IU (50 mcg) per tablet. Dosage Form: Oral tablet. Dosage: One tablet daily with largest meal. Duration: 90 days. Quantity: 90 tablets. Refills: 2 refills authorized. Prescription Number: RX-2025-078945. Pharmacy: City General Pharmacy. Clinical Indication: Vitamin D deficiency prevention, patient levels at lower end of normal (28 ng/mL), supplementation for bone health, immune function, limited sun exposure due to indoor occupation. Instructions: Take one tablet by mouth once daily with food, preferably with meal containing healthy fats for better absorption, swallow whole with full glass of water, take at same time daily, if miss dose take same day or skip, do not double doses, continue for full 3 months, store at room temperature away from moisture and heat. Expected Benefits: Improved bone health and calcium absorption, enhanced immune function, better mood and energy, reduced osteoporosis risk, cardiovascular support, improved muscle function. Side Effects: Common - mild nausea, constipation, dry mouth. Rare but serious - vitamin D toxicity signs (severe nausea, vomiting, weakness, frequent urination), high calcium signs (confusion, excessive thirst, kidney stones), allergic reactions. Precautions: Do not exceed dose, inform doctor of kidney disease or heart conditions, avoid taking with calcium supplements at same time, space 4 hours apart, monitor for hypercalcemia signs. Drug Interactions: May interact with thiazide diuretics, digoxin, corticosteroids, weight loss medications, cholesterol medications, seizure medications. Follow-up: Return in 3 months (October 2025) for vitamin D level recheck and assessment...',
      fullText: `PRESCRIPTION AND MEDICATION GUIDE
Date: July 17, 2025
Patient: Abdullah Mustafa
Patient ID: PAT-098765
Date of Birth: March 15, 1985
Age: 40 years
Gender: Male
Prescribing Physician: Dr. Sarah Johnson, MD
License Number: MD-CA-123456
DEA Number: Not applicable (non-controlled substance)
Facility: City General Hospital Primary Care Clinic
Phone: (555) 123-4567
Address: 123 Medical Center Drive, Healthcare City, HC 12345

PRESCRIPTION INFORMATION:
Medication Name: Vitamin D3 (Cholecalciferol)
Generic Name: Cholecalciferol
Brand Name: Various (generic acceptable)
Strength: 2000 IU (50 mcg) per tablet
Dosage Form: Oral tablet
Route of Administration: Oral
Dosage: One (1) tablet daily
Timing: Take with largest meal of the day
Duration: 90 days (3 months)
Quantity: 90 tablets
Refills: 2 (two) refills authorized
Days Supply: 90 days
Substitution: Generic substitution permitted
Prescription Number: RX-2025-078945
Date Written: July 17, 2025
Date Filled: July 17, 2025
Pharmacy: City General Pharmacy
Pharmacist: John Smith, RPh

CLINICAL INDICATION:
Vitamin D deficiency prevention and maintenance of optimal vitamin D levels. Patient's recent laboratory results indicated vitamin D levels at the lower end of normal range (28 ng/mL, normal 30-100 ng/mL). Supplementation recommended to achieve and maintain optimal levels for bone health, immune function, and overall wellness. Patient has limited sun exposure due to indoor occupation and lives in northern latitude with reduced sunlight during winter months.

DETAILED INSTRUCTIONS FOR USE:
1. Take one tablet by mouth once daily, preferably with your largest meal of the day (typically lunch or dinner).
2. Swallow tablet whole with a full glass of water. Do not crush, chew, or break the tablet.
3. Taking with food, especially foods containing healthy fats, enhances absorption of this fat-soluble vitamin.
4. Try to take at the same time each day to establish a routine and improve compliance.
5. If you miss a dose, take it as soon as you remember on the same day. If it's close to the next dose time, skip the missed dose and resume your regular schedule. Do not double doses.
6. Continue taking for the full 3-month period even if you feel well.
7. Store at room temperature (68-77°F) away from moisture, heat, and direct sunlight.
8. Keep out of reach of children and pets.

EXPECTED BENEFITS:
- Improved bone health and calcium absorption
- Enhanced immune system function
- Better mood and energy levels
- Reduced risk of osteoporosis and fractures
- Support for cardiovascular health
- Improved muscle function and strength
- Potential reduction in inflammation

POSSIBLE SIDE EFFECTS:
Common (usually mild and temporary):
- Mild nausea or upset stomach
- Constipation
- Dry mouth
- Metallic taste

Rare but serious (seek medical attention):
- Signs of vitamin D toxicity (hypervitaminosis D): severe nausea, vomiting, weakness, frequent urination
- Signs of high calcium levels (hypercalcemia): confusion, severe constipation, excessive thirst, increased urination, kidney stones
- Allergic reactions: rash, itching, swelling, severe dizziness, difficulty breathing

PRECAUTIONS AND WARNINGS:
1. Do not exceed recommended dose unless directed by your physician. More is not better with vitamin D.
2. Inform your doctor if you have or develop kidney disease, kidney stones, heart disease, or parathyroid disorders.
3. Avoid taking with other calcium supplements at the same time of day. Space them at least 4 hours apart if taking both.
4. Limit intake of calcium-fortified foods and beverages while on this supplement to avoid excessive calcium levels.
5. Monitor for signs of hypercalcemia: excessive thirst, increased urination, confusion, weakness, or bone pain.
6. This supplement may interact with certain medications. Inform all healthcare providers about this supplement.

DRUG INTERACTIONS:
Inform your doctor if you are taking:
- Thiazide diuretics (water pills) - may increase calcium levels
- Digoxin (heart medication) - high calcium may increase toxicity risk
- Corticosteroids - may reduce vitamin D effectiveness
- Weight loss medications (orlistat) - may reduce vitamin D absorption
- Cholesterol medications (cholestyramine) - may reduce vitamin D absorption
- Seizure medications (phenytoin, phenobarbital) - may reduce vitamin D levels
- Antacids containing aluminum - may interact with vitamin D

DIETARY RECOMMENDATIONS:
While taking this supplement, maintain a balanced diet including:
- Fatty fish (salmon, mackerel, sardines) - natural vitamin D sources
- Egg yolks - contain vitamin D
- Fortified dairy products - milk, yogurt, cheese
- Fortified cereals and orange juice
- Mushrooms exposed to UV light
- Adequate but not excessive calcium intake (1000-1200 mg daily from all sources)
- Moderate sun exposure (10-15 minutes daily when possible, with sun protection)

MONITORING AND FOLLOW-UP:
1. Return for follow-up appointment in 3 months (October 2025) for reassessment.
2. Laboratory testing: Vitamin D 25-hydroxy level will be rechecked in 3 months to assess response to supplementation.
3. Additional blood work may include calcium, phosphorus, and parathyroid hormone levels if indicated.
4. Based on follow-up results, dosage may be adjusted, continued, or discontinued.
5. Long-term maintenance dose may be recommended if levels normalize.

WHEN TO CONTACT YOUR DOCTOR:
Call immediately if you experience:
- Severe nausea, vomiting, or abdominal pain
- Excessive thirst or urination
- Confusion or mental status changes
- Severe weakness or fatigue
- Irregular heartbeat or chest pain
- Signs of allergic reaction
- Any other concerning symptoms

REFILL INFORMATION:
- Two refills authorized, each for 90 tablets
- Each refill provides a 3-month supply
- Total coverage: 9 months (initial fill plus 2 refills)
- Refills expire: July 17, 2026 (one year from date written)
- Contact office if additional refills needed after expiration

COST AND INSURANCE:
- This medication is typically covered by most insurance plans
- Generic versions are available and cost-effective
- Estimated copay: $5-15 per 90-day supply
- Over-the-counter versions available but prescription may be covered by insurance
- Contact pharmacy for specific pricing and insurance coverage

PATIENT EDUCATION:
Vitamin D is essential for bone health, immune function, and overall wellness. Many people have insufficient levels, especially those with limited sun exposure. This supplement is safe and effective when taken as directed. Consistency is key - take daily for best results. Do not stop taking without consulting your physician. Maintain regular follow-up appointments to monitor your progress.

PATIENT ACKNOWLEDGMENT:
I have received this prescription and medication guide. I understand the instructions for use, potential side effects, and precautions. I have had the opportunity to ask questions and all my questions have been answered. I agree to take this medication as prescribed and follow up as recommended.

Patient Signature: _________________ Date: _________________

PRESCRIBER NOTES:
Patient counseled on proper use, expected benefits, potential side effects, and importance of follow-up. Patient verbalized understanding. No contraindications identified. Prescription appropriate for patient's condition and health status.

Electronically prescribed and signed by:
Dr. Sarah Johnson, MD
Board Certified Internal Medicine
Date: July 17, 2025, 2:45 PM

This prescription is valid for one year from the date written. Refills must be requested before expiration date. For questions or concerns, contact City General Hospital Primary Care Clinic at (555) 123-4567.`,
      sender: 'self',
      synced: false,
      time: '02:45 PM',
      date: '2025-07-17',
      keywords: ['prescription', 'vitamin', 'd', 'supplements', 'medication'],
    },
  ]);

  const [filteredRecords, setFilteredRecords] = useState<UIRecord[]>([]);

  // Filter records based on search text, active filter, and sort
  useEffect(() => {
    // Always start with fresh records from database
    let filtered = [...records];

    // Apply filter
    switch (activeFilter) {
      case 'synced':
        filtered = filtered.filter(record => record.synced);
        break;
      case 'local':
        filtered = filtered.filter(record => !record.synced);
        break;
      case 'recent':
        // Sort by date, most recent first
        filtered = filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);
        break;
      case 'all':
      default:
        // No additional filtering
        break;
    }

    // Apply search
    if (searchText.trim()) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter(record =>
        record.text.toLowerCase().includes(searchLower) ||
        record.title.toLowerCase().includes(searchLower) ||
        record.keywords.some(keyword => keyword.toLowerCase().includes(searchLower))
      );
    }

    // Apply sort
    switch (sortBy) {
      case 'date-desc':
        filtered = filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        break;
      case 'date-asc':
        filtered = filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        break;
      case 'title-asc':
        filtered = filtered.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'title-desc':
        filtered = filtered.sort((a, b) => b.title.localeCompare(a.title));
        break;
    }

    setFilteredRecords(filtered);
  }, [searchText, records, activeFilter, sortBy]);

  const handleFilterSelect = (filter: 'all' | 'synced' | 'local' | 'recent') => {
    setActiveFilter(filter);
    setShowFilterMenu(false);
  };

  const handleSortSelect = (sort: 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc') => {
    setSortBy(sort);
    setShowFilterMenu(false);
  };

  const handleSearch = (text: string) => {
    setSearchText(text);
    
    if (text.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const searchLower = text.toLowerCase();
    const results: Array<{
      recordId: string;
      recordTitle: string;
      matches: Array<{ text: string; keyword: string }>;
    }> = [];

    records.forEach(record => {
      const matches: Array<{ text: string; keyword: string }> = [];
      const fullText = (record as any).fullText || record.text;
      const sentences = fullText.split(/[.!?\n]+/).filter((s: string) => s.trim());
      
      sentences.forEach((sentence: string) => {
        if (sentence.toLowerCase().includes(searchLower)) {
          matches.push({
            text: sentence.trim(),
            keyword: searchLower
          });
        }
      });

      if (matches.length > 0) {
        results.push({
          recordId: record.id,
          recordTitle: record.title,
          matches: matches.slice(0, 3) // Limit to 3 matches per record
        });
      }
    });

    setSearchResults(results);
  };

  const handleSearchResultClick = (recordId: string, keyword: string) => {
    setShowSearchModal(false);
    setSearchText('');
    setSearchResults([]);
    router.push(`/doctor/record-detail?id=${recordId}&highlight=${encodeURIComponent(keyword)}`);
  };

  useEffect(() => {
    if (hasSynced) {
      const updatedRecords = records.map((record) => ({
        ...record,
        synced: true,
      }));
      setRecords(updatedRecords);
    }
  }, [hasSynced]);

  const handleSaveRecord = async () => {
    if (recordText.trim()) {
      try {
        const recordRepo = new PouchMedicalRecordRepository();
        const userRepo = new PouchUserRepository();

        // Get current doctor user
        const doctorUser = await userRepo.getDeviceUser();

        if (!doctorUser || doctorUser.role !== 'doctor') {
          Alert.alert('Error', 'Doctor profile not found');
          return;
        }

        // Create the medical record
        const medicalRecord = await recordRepo.createRecord({
          patientId: patientId,
          patientName: formatFullName(patient!),
          content: {
            type: 'note',
            title: 'Doctor Note',
            description: recordText.trim(),
          },
          author: {
            type: 'doctor',
            id: doctorUser.id,
            name: formatFullName({
              firstName: doctorUser.firstName,
              middleName: doctorUser.middleName,
              lastName: doctorUser.lastName,
            }),
          },
          isEncrypted: false,
          isCompressed: false,
        });

        // Convert to UI format and add to records
        const newUIRecord: UIRecord = {
          id: medicalRecord._id,
          title: medicalRecord.content.title,
          text: medicalRecord.content.description.length > 150 ? medicalRecord.content.description.substring(0, 150) + '...' : medicalRecord.content.description,
          fullText: medicalRecord.content.description,
          sender: medicalRecord.author.type,
          synced: false,
          time: format(new Date(medicalRecord.createdAt), 'hh:mm a'),
          date: format(new Date(medicalRecord.createdAt), 'yyyy-MM-dd'),
          keywords: medicalRecord.content.description.toLowerCase().split(' ').filter((word, index, arr) =>
            word.length > 3 && arr.indexOf(word) === index
          ).slice(0, 10),
        };

        setRecords((prevRecords) => [...prevRecords, newUIRecord]);
        setRecordText('');
        setShowAddRecord(false);
      } catch (error) {
        console.error('Error saving record:', error);
        Alert.alert('Error', 'Failed to save record. Please try again.');
      }
    } else {
      Alert.alert('Error', 'Please enter a valid record.');
    }
  };

  const handleBack = () => {
    router.back();
  };

  const groupedRecords = filteredRecords.reduce((acc: { [key: string]: any[] }, record) => {
    const day = format(new Date(record.date), 'EEE, dd MMM yyyy'); // Format date with day of the week
    if (!acc[day]) {
      acc[day] = [];
    }
    acc[day].push(record);
    return acc;
  }, {});

    const renderGroupedRecords = () => {
    return Object.keys(groupedRecords).map((day) => (
      <View key={day} style={styles.dayGroup}>
        <Text style={styles.dayHeader}>{day}</Text>
        {groupedRecords[day].map((record: any) => (
          <TouchableOpacity
            key={record.id}
            style={[
              styles.recordBubble,
              record.sender === 'self' && styles.selfRecordBubble,
            ]}
            onPress={() => router.push(`/doctor/record-detail?id=${record.id}`)}
            activeOpacity={0.7}
          >
            <View style={styles.recordContent}>
              <Text style={styles.recordText}>{record.text}</Text>
              <View style={styles.recordFooter}>
                <Text style={styles.recordTime}>
                  {record.time}
                </Text>
                <Text
                  style={[
                    styles.recordStatus,
                    record.synced && styles.syncedRecordStatus,
                  ]}
                >
                  {record.synced ? '✓✓ Synced' : '✓ Stored Locally'}
                </Text>
              </View>
            </View>
            <View style={styles.recordArrow}>
              <Text style={styles.arrowText}>›</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    ));
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading patient data...</Text>
      </View>
    );
  }

  if (!patient) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>Patient not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Patient Header */}
      <View style={styles.patientHeader}>
        <View>
          <Text style={styles.patientName}>{formatFullName(patient)}</Text>
          <Text style={styles.patientId}>Patient ID: {patient._id}</Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionBar}>
        <TouchableOpacity style={styles.actionButton} onPress={() => setShowSearchModal(true)}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>⌕</Text>
          </View>
          <Text style={styles.actionButtonText}>Search</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.actionButton} onPress={() => setShowFilterMenu(!showFilterMenu)}>
          <View style={[styles.iconCircle, activeFilter !== 'all' && styles.activeFilterIcon]}>
            <Text style={[styles.iconText, activeFilter !== 'all' && styles.activeFilterText]}>⋮</Text>
          </View>
          <Text style={styles.actionButtonText}>Filter</Text>
          {activeFilter !== 'all' && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>•</Text>
            </View>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.addButton]}
          onPress={() => router.push({
            pathname: '/doctor/add-record',
            params: {
              patientId: patientId,
              patientName: formatFullName(patient)
            }
          })}
        >
          <View style={[styles.iconCircle, styles.addIconCircle]}>
            <Text style={[styles.iconText, styles.addIconText]}>+</Text>
          </View>
          <Text style={[styles.actionButtonText, styles.addButtonText]}>Add Record</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Menu */}
      {showFilterMenu && (
        <View style={styles.filterMenu}>
          <Text style={styles.filterMenuHeader}>FILTER BY</Text>
          
          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'all' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('all')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'all' && styles.activeFilterOptionText]}>
              All Records
            </Text>
            {activeFilter === 'all' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'synced' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('synced')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'synced' && styles.activeFilterOptionText]}>
              Synced Only
            </Text>
            {activeFilter === 'synced' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'local' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('local')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'local' && styles.activeFilterOptionText]}>
              Local Only
            </Text>
            {activeFilter === 'local' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'recent' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('recent')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'recent' && styles.activeFilterOptionText]}>
              Recent (Last 5)
            </Text>
            {activeFilter === 'recent' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <View style={styles.filterDivider} />
          
          <Text style={styles.filterMenuHeader}>SORT BY</Text>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'date-desc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('date-desc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'date-desc' && styles.activeFilterOptionText]}>
              Date (Newest First)
            </Text>
            {sortBy === 'date-desc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'date-asc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('date-asc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'date-asc' && styles.activeFilterOptionText]}>
              Date (Oldest First)
            </Text>
            {sortBy === 'date-asc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'title-asc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('title-asc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'title-asc' && styles.activeFilterOptionText]}>
              Title (A-Z)
            </Text>
            {sortBy === 'title-asc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'title-desc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('title-desc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'title-desc' && styles.activeFilterOptionText]}>
              Title (Z-A)
            </Text>
            {sortBy === 'title-desc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* Medical Records Section */}
      <View style={styles.recordsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Medical Records</Text>
          {activeFilter !== 'all' && (
            <TouchableOpacity onPress={() => setActiveFilter('all')}>
              <Text style={styles.clearFilterText}>Clear Filter</Text>
            </TouchableOpacity>
          )}
        </View>
        <ScrollView style={styles.recordsContainer} showsVerticalScrollIndicator={false}>
          {filteredRecords.map((record) => (
            <TouchableOpacity
              key={record.id}
              style={styles.recordCard}
              onPress={() => router.push(`/doctor/record-detail?id=${record.id}`)}
              activeOpacity={0.7}
            >
              <View style={styles.recordCardHeader}>
                <Text style={styles.recordTitle}>{record.title}</Text>
                <View style={[
                  styles.syncBadge,
                  record.synced ? styles.syncedBadge : styles.localBadge
                ]}>
                  <Text style={[
                    styles.syncBadgeText,
                    record.synced ? styles.syncedText : styles.localText
                  ]}>
                    {record.synced ? '✓✓ Synced' : '✓ Local'}
                  </Text>
                </View>
              </View>
              <Text style={styles.recordPreview} numberOfLines={2}>
                {record.text}
              </Text>
              <View style={styles.recordFooter}>
                <Text style={styles.recordDate}>
                  {format(new Date(record.date), 'MMM dd, yyyy')} • {record.time}
                </Text>
                <Text style={styles.recordArrow}>›</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Search Modal */}
      <Modal
        visible={showSearchModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSearchModal(false)}
      >
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalContent}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>Search Records</Text>
              <TouchableOpacity onPress={() => {
                setShowSearchModal(false);
                setSearchText('');
                setSearchResults([]);
              }}>
                <Text style={styles.searchModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Type to search in records..."
              value={searchText}
              onChangeText={handleSearch}
              autoFocus={true}
              placeholderTextColor="#94a3b8"
            />

            {searchText.trim().length > 0 && searchResults.length === 0 && (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>No matches found</Text>
              </View>
            )}

            <ScrollView style={styles.searchResultsContainer} showsVerticalScrollIndicator={false}>
              {searchResults.map((result, index) => (
                <View key={index} style={styles.searchResultGroup}>
                  <Text style={styles.searchResultTitle}>{result.recordTitle}</Text>
                  {result.matches.map((match, matchIndex) => (
                    <TouchableOpacity
                      key={matchIndex}
                      style={styles.searchResultItem}
                      onPress={() => handleSearchResultClick(result.recordId, match.keyword)}
                    >
                      <HighlightedSearchText text={match.text} keyword={match.keyword} />
                      <Text style={styles.searchResultArrow}>›</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const HighlightedSearchText = ({ text, keyword }: { text: string; keyword: string }) => {
  const parts = text.split(new RegExp(`(${keyword})`, 'gi'));
  
  return (
    <Text style={styles.searchResultText}>
      {parts.map((part, index) => {
        if (part.toLowerCase() === keyword.toLowerCase()) {
          return (
            <Text key={index} style={styles.highlightedKeyword}>
              {part}
            </Text>
          );
        }
        return <Text key={index}>{part}</Text>;
      })}
    </Text>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  patientHeader: {
    backgroundColor: '#ffffff',
    paddingVertical: 24,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  patientName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
  },
  patientId: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  actionBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  addButton: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIconCircle: {
    backgroundColor: '#ffffff',
  },
  iconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#64748b',
  },
  addIconText: {
    color: '#3b82f6',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  addButtonText: {
    color: '#ffffff',
  },
  activeFilterIcon: {
    backgroundColor: '#3b82f6',
  },
  activeFilterText: {
    color: '#ffffff',
  },
  filterBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  filterBadgeText: {
    fontSize: 8,
    color: '#ef4444',
  },
  filterMenu: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  filterMenuHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    letterSpacing: 0.5,
  },
  filterDivider: {
    height: 8,
    backgroundColor: '#f8fafc',
    marginVertical: 4,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  activeFilterOption: {
    backgroundColor: '#f0f9ff',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    fontWeight: '500',
  },
  activeFilterOptionText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: 'bold',
  },
  recordsSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  clearFilterText: {
    fontSize: 14,
    color: '#3b82f6',
    fontFamily: 'Arial, sans-serif',
    fontWeight: '600',
  },
  recordsContainer: {
    flex: 1,
  },
  recordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  recordCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  recordTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    flex: 1,
    marginRight: 8,
  },
  syncBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  syncedBadge: {
    backgroundColor: '#dcfce7',
  },
  localBadge: {
    backgroundColor: '#fef3c7',
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
  },
  syncedText: {
    color: '#16a34a',
  },
  localText: {
    color: '#d97706',
  },
  recordPreview: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    lineHeight: 20,
    marginBottom: 12,
  },
  recordFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recordDate: {
    fontSize: 12,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
  },
  recordArrow: {
    fontSize: 20,
    color: '#cbd5e1',
    fontWeight: 'bold',
  },
  searchModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  searchModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 600,
    maxHeight: '80%',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  searchModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  searchModalClose: {
    fontSize: 22,
    color: '#64748b',
    fontWeight: 'bold',
  },
  searchInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Arial, sans-serif',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    margin: 20,
    marginBottom: 12,
  },
  noResultsContainer: {
    padding: 40,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
  },
  searchResultsContainer: {
    maxHeight: 400,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  searchResultGroup: {
    marginBottom: 20,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3b82f6',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  searchResultItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchResultText: {
    fontSize: 14,
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    lineHeight: 20,
    flex: 1,
    marginRight: 8,
  },
  searchResultArrow: {
    fontSize: 18,
    color: '#cbd5e1',
    fontWeight: 'bold',
  },
  highlightedKeyword: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    fontWeight: 'bold',
    paddingHorizontal: 2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#ef4444',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
});