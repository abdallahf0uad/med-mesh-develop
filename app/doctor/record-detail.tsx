import { Fonts } from '../../constants/Fonts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function DoctorRecordDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const highlightKeyword = params.highlight as string || '';
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [hasScrolled, setHasScrolled] = useState(false);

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
All values within normal limits. Patient shows excellent blood health markers with no signs of infection, anemia, or other blood disorders. The complete blood count demonstrates normal red blood cell production and morphology. White blood cell differential is within normal ranges with no evidence of infection or immune system abnormalities. Platelet count is adequate for normal clotting function. Metabolic panel shows excellent kidney function with normal electrolyte balance. Lipid profile is optimal with good cholesterol ratios, indicating low cardiovascular risk. Liver function tests are normal, suggesting healthy hepatic function. Thyroid function is within normal range. Patient should continue current health regimen including balanced diet, regular exercise, and adequate hydration. Recommend follow-up blood work in 12 months for routine monitoring.`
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
Date: July 19, 2025, 11:00 AM`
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
Patient appears in excellent health with no acute concerns. All systems reviewed and found to be normal. No significant changes from previous examination.

PLAN:
Continue current lifestyle and health practices. Schedule follow-up in 12 months for next annual examination. Recommended annual flu vaccination. Maintain regular exercise and balanced diet.`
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
Vitamin D deficiency prevention and maintenance of optimal vitamin D levels.

INSTRUCTIONS:
Take one tablet daily with food to enhance absorption. Continue for 3 months, then reassess vitamin D levels with blood test.

PRECAUTIONS:
Monitor for signs of hypercalcemia (excessive calcium). Avoid taking with other calcium supplements simultaneously. Report any unusual symptoms such as nausea, vomiting, or excessive thirst.`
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
      <ScrollView 
        ref={scrollViewRef}
        style={styles.content} 
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.documentContainer}>
          {highlightKeyword ? (
            <HighlightedText 
              text={recordData.plaintext} 
              keyword={highlightKeyword}
              scrollViewRef={scrollViewRef}
              hasScrolled={hasScrolled}
              setHasScrolled={setHasScrolled}
            />
          ) : (
            <Text style={styles.plaintextDocument}>{recordData.plaintext}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const HighlightedText = ({ 
  text, 
  keyword, 
  scrollViewRef,
  hasScrolled,
  setHasScrolled
}: { 
  text: string; 
  keyword: string;
  scrollViewRef: React.RefObject<ScrollView | null>;
  hasScrolled: boolean;
  setHasScrolled: (value: boolean) => void;
}) => {
  const parts = text.split(new RegExp(`(${keyword})`, 'gi'));
  let isFirstHighlight = true;

  const handleFirstHighlightLayout = (event: any) => {
    if (!hasScrolled && scrollViewRef.current) {
      const { y } = event.nativeEvent.layout;
      // Scroll to the highlighted text with some offset for better visibility
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 100), animated: true });
        setHasScrolled(true);
      }, 100);
    }
  };
  
  return (
    <Text style={styles.plaintextDocument}>
      {parts.map((part, index) => {
        if (part.toLowerCase() === keyword.toLowerCase()) {
          const shouldMeasure = isFirstHighlight;
          isFirstHighlight = false;
          
          return (
            <Text 
              key={index} 
              style={styles.highlightedText}
              onLayout={shouldMeasure ? handleFirstHighlightLayout : undefined}
            >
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
  backButton: {
    backgroundColor: '#0F8B8D',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  backButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
    fontFamily: Fonts.system,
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
  categoryText: {
    fontSize: 12,
    color: '#0F8B8D',
    fontWeight: '600',
    fontFamily: Fonts.system,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  highlightedText: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    fontWeight: 'bold',
  },
});
