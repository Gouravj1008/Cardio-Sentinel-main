import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';

// Helper function to format date
const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Date(date).toLocaleString();
};

// Helper function to get Cardio Sentinel logo as base64
const getCardioSentinelLogo = () => {
  const logoSvg = `<svg viewBox="0 0 310 82" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="5" y1="70" x2="90" y2="5" gradientUnits="userSpaceOnUse"><stop stop-color="#08163f"/><stop offset=".5" stop-color="#159bd7"/><stop offset="1" stop-color="#08d5bd"/></linearGradient></defs>
    <g transform="translate(2 3) scale(.65)">
      <g fill="url(#g)"><rect x="2" y="47" width="5" height="5"/><rect x="10" y="57" width="4" height="4"/><rect x="13" y="39" width="7" height="7"/><rect x="21" y="51" width="6" height="6"/></g>
      <path d="M30 43C24 26 34 12 50 12c10 0 18 5 24 14 6-9 14-14 24-14 17 0 27 14 21 31M31 69c10 17 25 29 43 38 17-9 32-21 43-38" fill="none" stroke="url(#g)" stroke-width="8" stroke-linecap="round"/>
      <path d="M24 59h31l5-15 7 34 8-51 9 42 7-18 7 8h25" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <text x="91" y="43" font-family="Arial, sans-serif" font-size="27" font-weight="700" fill="#08163f">Cardio<tspan fill="#159bd7">Sentinel</tspan></text>
    <rect x="264" y="20" width="32" height="28" rx="7" fill="#08c8c0"/>
    <text x="271" y="41" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="white">AI</text>
    <text x="94" y="61" font-family="Arial, sans-serif" font-size="7" font-weight="700" letter-spacing="3" fill="#42526f">PREDICT. PREVENT. PROTECT.</text>
  </svg>`;
  
  return 'data:image/svg+xml;base64,' + btoa(logoSvg);
};

/**
 * Export prescriptions to PDF
 * @param {Array} prescriptions - Array of prescription objects
 * @param {String} patientName - Name of the patient
 * @param {String} doctorName - Name of the doctor (optional, for doctor-side exports)
 * @param {String} fileName - Custom file name for download
 */
export const exportToPDF = (prescriptions, patientName, doctorName = null, fileName = 'prescriptions') => {
  try {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    let yPosition = 10;
    const margin = 10;
    const contentWidth = pageWidth - 2 * margin;
    
    // Add logo
    const logoUrl = getCardioSentinelLogo();
    pdf.addImage(logoUrl, 'SVG', pageWidth - 72, margin, 62, 16);
    
    yPosition += 20;
    
    // Title
    pdf.setFontSize(18);
    pdf.setTextColor(0, 242, 212);
    pdf.text('Prescription History Report', margin, yPosition);
    
    yPosition += 10;
    
    // Patient and Doctor info
    pdf.setFontSize(10);
    pdf.setTextColor(50, 50, 50);
    pdf.text(`Patient: ${patientName || 'N/A'}`, margin, yPosition);
    yPosition += 6;
    
    if (doctorName) {
      pdf.text(`Doctor: ${doctorName}`, margin, yPosition);
      yPosition += 6;
    }
    
    pdf.text(`Generated: ${formatDate(new Date())}`, margin, yPosition);
    yPosition += 6;
    
    pdf.text(`Total Prescriptions: ${prescriptions.length}`, margin, yPosition);
    yPosition += 10;
    
    // Divider line
    pdf.setDrawColor(0, 242, 212);
    pdf.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 8;
    
    // Prescriptions
    prescriptions.forEach((prescription, index) => {
      // Check if we need a new page
      if (yPosition > pageHeight - 30) {
        pdf.addPage();
        yPosition = margin;
      }
      
      // Prescription header
      pdf.setFontSize(11);
      pdf.setTextColor(0, 50, 100);
      pdf.text(`Prescription #${index + 1}`, margin, yPosition);
      yPosition += 6;
      
      // Doctor name (if not in header)
      if (!doctorName && prescription.doctor) {
        pdf.setFontSize(9);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`Doctor: ${prescription.doctor.name || 'N/A'}`, margin + 2, yPosition);
        yPosition += 5;
      }
      
      // Date
      pdf.setFontSize(9);
      pdf.setTextColor(100, 100, 100);
      const dateStr = formatDate(prescription.approvedAt || prescription.createdAt);
      pdf.text(`Date: ${dateStr}`, margin + 2, yPosition);
      yPosition += 5;
      
      // Status
      pdf.setTextColor(0, 150, 100);
      pdf.text(`Status: ${(prescription.status || 'unknown').toUpperCase()}`, margin + 2, yPosition);
      yPosition += 6;
      
      // Prescription text
      pdf.setFontSize(9);
      pdf.setTextColor(0, 0, 0);
      const prescriptionText = prescription.prescriptionText || prescription.doctorNotes || 'No text recorded';
      const textLines = pdf.splitTextToSize(prescriptionText, contentWidth - 4);
      pdf.text(textLines, margin + 2, yPosition);
      yPosition += textLines.length * 5 + 3;
      
      // Items (if any)
      if (prescription.items && prescription.items.length > 0) {
        pdf.setFontSize(9);
        pdf.setTextColor(50, 50, 150);
        pdf.text('Medications:', margin + 2, yPosition);
        yPosition += 4;
        
        prescription.items.forEach((item) => {
          pdf.setFontSize(8);
          pdf.setTextColor(50, 50, 50);
          const itemText = `• ${item.title || 'N/A'}${item.action ? ' - ' + item.action : ''}${item.duration ? ' (' + item.duration + ')' : ''}`;
          const itemLines = pdf.splitTextToSize(itemText, contentWidth - 8);
          pdf.text(itemLines, margin + 4, yPosition);
          yPosition += itemLines.length * 4 + 1;
        });
        yPosition += 2;
      }
      
      // Separator
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin + 2, yPosition, pageWidth - margin - 2, yPosition);
      yPosition += 6;
    });
    
    // Save
    const timestamp = new Date().toISOString().split('T')[0];
    const fullFileName = `${fileName}_${timestamp}.pdf`;
    pdf.save(fullFileName);
    
    return { success: true, message: `PDF exported as ${fullFileName}` };
  } catch (error) {
    console.error('PDF export error:', error);
    return { success: false, message: `Error exporting to PDF: ${error.message}` };
  }
};

/**
 * Export prescriptions to CSV
 * @param {Array} prescriptions - Array of prescription objects
 * @param {String} patientName - Name of the patient
 * @param {String} doctorName - Name of the doctor (optional, for doctor-side exports)
 * @param {String} fileName - Custom file name for download
 */
export const exportToCSV = (prescriptions, patientName, doctorName = null, fileName = 'prescriptions') => {
  try {
    // Prepare data for CSV
    const csvData = prescriptions.map((prescription, index) => ({
      '#': index + 1,
      'Patient': patientName || 'N/A',
      'Doctor': doctorName || prescription.doctor?.name || 'N/A',
      'Date': formatDate(prescription.approvedAt || prescription.createdAt),
      'Status': prescription.status || 'unknown',
      'Prescription Text': prescription.prescriptionText || prescription.doctorNotes || 'No text',
      'Medications': prescription.items?.map(item => 
        `${item.title}${item.action ? ' - ' + item.action : ''}${item.duration ? ' (' + item.duration + ')' : ''}`
      ).join('; ') || 'N/A',
      'Medication Count': prescription.items?.length || 0,
    }));
    
    // Create worksheet
    const worksheet = XLSX.utils.json_to_sheet(csvData);
    
    // Set column widths
    const colWidths = [4, 15, 20, 20, 12, 35, 40, 18];
    worksheet['!cols'] = colWidths.map(width => ({ wch: width }));
    
    // Create workbook
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Prescriptions');
    
    // Add metadata sheet
    const metaData = [[
      'Report Generated',
      formatDate(new Date()),
    ], [
      'Patient',
      patientName || 'N/A',
    ], [
      'Doctor',
      doctorName || 'Multiple Doctors',
    ], [
      'Total Prescriptions',
      prescriptions.length,
    ]];
    
    const metaSheet = XLSX.utils.aoa_to_sheet(metaData);
    metaSheet['!cols'] = [{ wch: 20 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(workbook, metaSheet, 'Report Info');
    
    // Save
    const timestamp = new Date().toISOString().split('T')[0];
    const fullFileName = `${fileName}_${timestamp}`;
    XLSX.writeFile(workbook, `${fullFileName}.xlsx`);
    
    return { success: true, message: `CSV exported as ${fullFileName}.xlsx` };
  } catch (error) {
    console.error('CSV export error:', error);
    return { success: false, message: `Error exporting to CSV: ${error.message}` };
  }
};

/**
 * Filter prescriptions by search text and date range
 * @param {Array} prescriptions - Array of prescription objects
 * @param {String} searchText - Search term
 * @param {Date} startDate - Start date filter
 * @param {Date} endDate - End date filter
 * @returns {Array} - Filtered prescriptions
 */
export const filterPrescriptions = (prescriptions, searchText = '', startDate = null, endDate = null) => {
  return prescriptions.filter(prescription => {
    // Search filter
    if (searchText.trim()) {
      const search = searchText.toLowerCase();
      const matchesSearch = 
        (prescription.prescriptionText && prescription.prescriptionText.toLowerCase().includes(search)) ||
        (prescription.doctorNotes && prescription.doctorNotes.toLowerCase().includes(search)) ||
        (prescription.doctor?.name && prescription.doctor.name.toLowerCase().includes(search)) ||
        (prescription.items && prescription.items.some(item => 
          item.title?.toLowerCase().includes(search) || 
          item.action?.toLowerCase().includes(search)
        ));
      
      if (!matchesSearch) return false;
    }
    
    // Date range filter
    if (startDate || endDate) {
      const prescriptionDate = new Date(prescription.approvedAt || prescription.createdAt);
      
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (prescriptionDate < start) return false;
      }
      
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (prescriptionDate > end) return false;
      }
    }
    
    return true;
  });
};
