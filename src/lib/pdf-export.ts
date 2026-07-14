import jsPDF from 'jspdf';

export function exportTextAsPDF(content: string, filename: string, title?: string) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  if (title) {
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(title, margin, y);
    y += 12;
    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');

  const lines = doc.splitTextToSize(content, maxWidth);
  for (const line of lines) {
    if (y > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += 6;
  }

  doc.save(filename);
}

export function exportResumePDF(data: {
  name: string;
  email: string;
  phone: string;
  summary: string;
  skills: string[];
  experience: { title: string; company: string; duration: string; bullets: string[] }[];
  education: { degree: string; school: string; year: string }[];
}, filename: string) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  // Name
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text(data.name || 'Candidate', margin, y);
  y += 8;

  // Contact
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  const contact = [data.email, data.phone].filter(Boolean).join(' | ');
  if (contact) { doc.text(contact, margin, y); y += 8; }
  doc.setTextColor(0);

  // Summary
  if (data.summary) {
    y += 2;
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('PROFESSIONAL SUMMARY', margin, y);
    y += 2;
    doc.setDrawColor(50);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const summaryLines = doc.splitTextToSize(data.summary, maxWidth);
    for (const line of summaryLines) { doc.text(line, margin, y); y += 5; }
    y += 4;
  }

  // Skills
  if (data.skills.length > 0) {
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('SKILLS', margin, y);
    y += 2;
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const skillText = data.skills.join(' • ');
    const skillLines = doc.splitTextToSize(skillText, maxWidth);
    for (const line of skillLines) { doc.text(line, margin, y); y += 5; }
    y += 4;
  }

  // Experience
  if (data.experience.length > 0) {
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('EXPERIENCE', margin, y);
    y += 2;
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    for (const exp of data.experience) {
      if (y > 260) { doc.addPage(); y = margin; }
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(exp.title || 'Position', margin, y);
      y += 5;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80);
      doc.text(`${exp.company || ''} ${exp.duration ? `| ${exp.duration}` : ''}`, margin, y);
      doc.setTextColor(0);
      y += 5;

      for (const bullet of exp.bullets || []) {
        if (y > 270) { doc.addPage(); y = margin; }
        const bulletLines = doc.splitTextToSize(`• ${bullet}`, maxWidth - 5);
        for (const line of bulletLines) { doc.text(line, margin + 3, y); y += 5; }
      }
      y += 3;
    }
  }

  // Education
  if (data.education.length > 0) {
    if (y > 250) { doc.addPage(); y = margin; }
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('EDUCATION', margin, y);
    y += 2;
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    for (const edu of data.education) {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(edu.degree || 'Degree', margin, y);
      y += 5;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`${edu.school || ''} ${edu.year ? `| ${edu.year}` : ''}`, margin, y);
      y += 7;
    }
  }

  doc.save(filename);
}
