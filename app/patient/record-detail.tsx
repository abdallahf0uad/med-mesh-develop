import { Fonts } from '../../constants/Fonts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function RecordDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  // Mock data - simple plaintext documents
  const getRecordData = (id: string) => {
    const records = {
      '1': {
        title: 'Blood Test Results',
        date: 'Sat, 20 Jul 2025 at 10:30 AM',
        status: 'Synced',
        plaintext: `BLOOD TEST RESULTS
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
All values within normal limits. Patient shows excellent blood health markers with no signs of infection, anemia, or other blood disorders.`
      },
      '2': {
        title: 'X-Ray Report',
        date: 'Fri, 19 Jul 2025 at 11:00 AM',
        status: 'Local',
        plaintext: `CHEST X-RAY REPORT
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
Routine annual physical examination. No acute symptoms.

EXAMINATION:
Study Type: Chest X-Ray (PA and Lateral Views)
Technique: Digital radiography
Views Obtained: Posteroanterior (PA) and Left Lateral
Exposure: 120 kVp, 3.2 mAs
Image Quality: Excellent, adequate inspiration, no motion artifact

DETAILED FINDINGS:

LUNGS AND AIRWAYS:
The lungs are well expanded and clear bilaterally. No focal consolidation, infiltrate, mass, or nodule is identified.

HEART AND MEDIASTINUM:
The cardiac silhouette is normal in size and configuration. Cardiothoracic ratio is within normal limits at approximately 0.45.

IMPRESSION:
1. Normal chest X-ray examination.
2. Clear bilateral lung fields with no evidence of acute cardiopulmonary disease.`
      },
      '3': {
        title: 'Annual Physical Examination',
        date: 'Thu, 18 Jul 2025 at 09:15 AM',
        status: 'Synced',
        plaintext: `ANNUAL PHYSICAL EXAMINATION
Date: July 18, 2025
Patient: Abdullah Mustafa
ID: PAT-098765

Visit Type: Annual Physical Examination
Chief Complaint: Routine annual checkup

VITAL SIGNS:
Blood Pressure: 120/80 mmHg (Normal)
Heart Rate: 72 bpm (Normal)
Temperature: 98.6°F (Normal)
Respiratory Rate: 16 breaths/min
Oxygen Saturation: 98%

ASSESSMENT:
Patient appears in excellent health with no acute concerns.`
      },
      '4': {
        title: 'Prescription - Vitamin D',
        date: 'Wed, 17 Jul 2025 at 02:45 PM',
        status: 'Local',
        plaintext: `PRESCRIPTION
Date: July 17, 2025
Patient: Abdullah Mustafa
ID: PAT-098765

MEDICATION: Vitamin D3 (Cholecalciferol)
Strength: 2000 IU
Dosage: One tablet daily
Quantity: 90 tablets
Refills: 2

INDICATION:
Vitamin D deficiency prevention and maintenance of optimal vitamin D levels.`
      }
    };

    return records[id as keyof typeof records] || {
      title: 'Record not found',
      date: '',
      status: 'Unknown',
      plaintext: 'No record found with this ID.'
    };
  };

  const recordData = getRecordData(params.id as string);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionText}>Export</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Record Info Header */}
      <View style={styles.recordHeader}>
        <Text style={styles.recordTitle}>{recordData.title}</Text>
        <Text style={styles.recordDate}>{recordData.date}</Text>
        <View style={styles.statusContainer}>
          <View style={[
            styles.statusBadge, 
            recordData.status === 'Synced' ? styles.syncedBadge : styles.localBadge
          ]}>
            <Text style={[
              styles.statusText,
              recordData.status === 'Synced' ? styles.syncedText : styles.localText
            ]}>
              {recordData.status === 'Synced' ? '✓✓ Synced' : '✓ Stored Locally'}
            </Text>
          </View>
        </View>
      </View>

      {/* Plaintext Document Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.documentContainer}>
          <Text style={styles.plaintextDocument}>{recordData.plaintext}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0F8B8D',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  actionText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  recordHeader: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  recordTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  recordDate: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  syncedBadge: {
    backgroundColor: '#dcfce7',
  },
  localBadge: {
    backgroundColor: '#fef3c7',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  syncedText: {
    color: '#16A085',
  },
  localText: {
    color: '#d97706',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  documentContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  plaintextDocument: {
    fontSize: 14,
    color: '#12343B',
    fontFamily: 'Courier, monospace',
    lineHeight: 22,
    letterSpacing: 0.3,
  },
});
