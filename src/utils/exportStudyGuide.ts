import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import type { MarginNote, StudyGuide } from '../types/studyGuide';

export type ExportFormat = 'pdf' | 'docx' | 'md' | 'txt';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function makeFileSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'study-guide'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function buildMarkdown(guide: StudyGuide, marginNotes: MarginNote[] = []): string {
  const lines: string[] = [];
  const generatedDate = new Date(guide.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  lines.push(`# ${guide.title}`);
  lines.push('');
  lines.push(`- **Subject:** ${guide.subject}`);
  lines.push(`- **Source:** ${guide.sourceLabel}`);
  if (guide.sourceUrl) lines.push(`- **URL:** ${guide.sourceUrl}`);
  lines.push(`- **Length:** ${guide.durationOrLength}`);
  lines.push(`- **Topics Detected:** ${guide.topics.length}`);
  lines.push(`- **Generated:** ${generatedDate}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  lines.push('## Executive Overview');
  lines.push('');
  lines.push(guide.revisionNotes.executiveSummary);
  lines.push('');

  if (guide.revisionNotes.learningObjectives.length > 0) {
    lines.push('### Learning Objectives');
    lines.push('');
    for (const obj of guide.revisionNotes.learningObjectives) {
      lines.push(`- ${obj}`);
    }
    lines.push('');
  }

  lines.push(`## Topic Breakdown (${guide.topics.length} Topics)`);
  lines.push('');
  for (const topic of guide.topics) {
    lines.push(`### ${String(topic.order).padStart(2, '0')}. ${topic.title} (\`${topic.timestamp}\`)`);
    lines.push('');
    lines.push(topic.summary);
    if (topic.subPoints.length > 0) {
      lines.push('');
      for (const sp of topic.subPoints) {
        lines.push(`- ${sp}`);
      }
    }
    if (topic.keyTerms.length > 0) {
      lines.push('');
      lines.push(`**Key Terms:** ${topic.keyTerms.join(' · ')}`);
    }
    lines.push('');
  }

  if (guide.revisionNotes.sections.length > 0) {
    lines.push('## In-Depth Revision Notes');
    lines.push('');
    guide.revisionNotes.sections.forEach((sec, idx) => {
      lines.push(`### ${idx + 1}. ${sec.heading}`);
      lines.push('');
      lines.push(sec.explanation);
      lines.push('');
      for (const kp of sec.keyPoints) {
        lines.push(`- ${kp}`);
      }
      if (sec.example) {
        lines.push('');
        lines.push(`> **Real-World Example:** ${sec.example}`);
      }
      if (sec.formulaOrCode) {
        lines.push('');
        lines.push('```');
        lines.push(sec.formulaOrCode);
        lines.push('```');
      }
      lines.push('');
    });
  }

  if (guide.revisionNotes.definitions.length > 0) {
    lines.push('## Key Definitions & Glossary');
    lines.push('');
    for (const def of guide.revisionNotes.definitions) {
      lines.push(`- **${def.term}:** ${def.definition}${def.context ? ` *(Context: ${def.context})*` : ''}`);
    }
    lines.push('');
  }

  if (guide.revisionNotes.cheatSheet.length > 0) {
    lines.push('## Exam Quick-Recall Cheat Sheet');
    lines.push('');
    guide.revisionNotes.cheatSheet.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item}`);
    });
    lines.push('');
  }

  if (guide.revisionNotes.commonPitfalls.length > 0) {
    lines.push('## Common Pitfalls & Exam Traps');
    lines.push('');
    for (const pitfall of guide.revisionNotes.commonPitfalls) {
      lines.push(`- ${pitfall}`);
    }
    lines.push('');
  }

  if (marginNotes.length > 0) {
    lines.push('## Personal Margin Notes');
    lines.push('');
    for (const note of marginNotes) {
      lines.push(`### ${note.sectionRef}`);
      if (note.highlightText) {
        lines.push(`> "${note.highlightText}"`);
      }
      lines.push(note.content);
      lines.push('');
    }
  }

  lines.push(`## Practice Quiz — Set #${guide.quizRound} (${guide.quiz.length} Questions & Answer Key)`);
  lines.push('');
  guide.quiz.forEach((q, idx) => {
    lines.push(`**${idx + 1}. ${q.question}**`);
    lines.push('');
    q.options.forEach((opt, optIdx) => {
      lines.push(`- ${OPTION_LETTERS[optIdx] ?? optIdx + 1}. ${opt}`);
    });
    lines.push('');
    lines.push(
      `> **Answer:** ${OPTION_LETTERS[q.correctIndex] ?? q.correctIndex + 1}. ${q.options[q.correctIndex]}`
    );
    lines.push(`> **Explanation:** ${q.explanation}`);
    lines.push('');
  });

  return lines.join('\n');
}

export function buildPlainText(guide: StudyGuide, marginNotes: MarginNote[] = []): string {
  const lines: string[] = [];
  const divider = '='.repeat(72);
  const subDivider = '-'.repeat(56);

  lines.push(guide.title.toUpperCase());
  lines.push(divider);
  lines.push(`Subject: ${guide.subject}`);
  lines.push(`Source: ${guide.sourceLabel}`);
  if (guide.sourceUrl) lines.push(`URL: ${guide.sourceUrl}`);
  lines.push(`Length: ${guide.durationOrLength} | Topics: ${guide.topics.length}`);
  lines.push('');

  lines.push('EXECUTIVE OVERVIEW');
  lines.push(subDivider);
  lines.push(guide.revisionNotes.executiveSummary);
  lines.push('');

  if (guide.revisionNotes.learningObjectives.length > 0) {
    lines.push('LEARNING OBJECTIVES');
    guide.revisionNotes.learningObjectives.forEach((obj, i) => lines.push(`  ${i + 1}. ${obj}`));
    lines.push('');
  }

  lines.push(`TOPIC BREAKDOWN (${guide.topics.length} TOPICS)`);
  lines.push(subDivider);
  for (const t of guide.topics) {
    lines.push(`[${String(t.order).padStart(2, '0')}] ${t.title} (${t.timestamp})`);
    lines.push(`  ${t.summary}`);
    for (const sp of t.subPoints) lines.push(`    * ${sp}`);
    if (t.keyTerms.length > 0) lines.push(`  Key Terms: ${t.keyTerms.join(', ')}`);
    lines.push('');
  }

  if (guide.revisionNotes.sections.length > 0) {
    lines.push('IN-DEPTH REVISION NOTES');
    lines.push(subDivider);
    guide.revisionNotes.sections.forEach((sec, idx) => {
      lines.push(`${idx + 1}. ${sec.heading}`);
      lines.push(`  ${sec.explanation}`);
      for (const kp of sec.keyPoints) lines.push(`    - ${kp}`);
      if (sec.example) lines.push(`  Example: ${sec.example}`);
      if (sec.formulaOrCode) lines.push(`  Formula/Code:\n    ${sec.formulaOrCode}`);
      lines.push('');
    });
  }

  if (guide.revisionNotes.definitions.length > 0) {
    lines.push('KEY DEFINITIONS & GLOSSARY');
    lines.push(subDivider);
    for (const d of guide.revisionNotes.definitions) {
      lines.push(`- ${d.term}: ${d.definition}`);
      if (d.context) lines.push(`  Context: ${d.context}`);
    }
    lines.push('');
  }

  if (guide.revisionNotes.cheatSheet.length > 0) {
    lines.push('EXAM QUICK-RECALL CHEAT SHEET');
    lines.push(subDivider);
    guide.revisionNotes.cheatSheet.forEach((item, idx) => lines.push(`  ${idx + 1}. ${item}`));
    lines.push('');
  }

  if (guide.revisionNotes.commonPitfalls.length > 0) {
    lines.push('COMMON PITFALLS');
    lines.push(subDivider);
    guide.revisionNotes.commonPitfalls.forEach((item) => lines.push(`  - ${item}`));
    lines.push('');
  }

  if (marginNotes.length > 0) {
    lines.push('PERSONAL MARGIN NOTES');
    lines.push(subDivider);
    for (const n of marginNotes) {
      lines.push(`[${n.sectionRef}]`);
      if (n.highlightText) lines.push(`  Highlight: "${n.highlightText}"`);
      lines.push(`  Note: ${n.content}`);
      lines.push('');
    }
  }

  lines.push(`PRACTICE QUIZ — SET #${guide.quizRound} (WITH ANSWER KEY)`);
  lines.push(subDivider);
  guide.quiz.forEach((q, idx) => {
    lines.push(`Q${idx + 1}. ${q.question}`);
    q.options.forEach((opt, optIdx) => lines.push(`   ${OPTION_LETTERS[optIdx]}. ${opt}`));
    lines.push(`   Answer: ${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}`);
    lines.push(`   Explanation: ${q.explanation}`);
    lines.push('');
  });

  return lines.join('\n');
}

function exportAsPdf(guide: StudyGuide, marginNotes: MarginNote[]): void {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 18;
  const maxWidth = pageWidth - marginX * 2;
  let y = 20;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      pdf.addPage();
      y = 20;
    }
  };

  const writeWrapped = (
    text: string,
    opts: { size?: number; bold?: boolean; color?: [number, number, number]; indent?: number; gapAfter?: number } = {}
  ) => {
    const size = opts.size ?? 10;
    const indent = opts.indent ?? 0;
    const lineHeight = size * 0.48;
    pdf.setFont('helvetica', opts.bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    const [r, g, b] = opts.color ?? [30, 41, 59];
    pdf.setTextColor(r, g, b);

    const wrapped = pdf.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of wrapped) {
      ensureSpace(lineHeight + 2);
      pdf.text(line, marginX + indent, y);
      y += lineHeight;
    }
    y += opts.gapAfter ?? 2.5;
  };

  const writeSectionHeading = (title: string) => {
    ensureSpace(14);
    y += 3;
    pdf.setDrawColor(226, 232, 240);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 6;
    writeWrapped(title, { size: 13, bold: true, color: [79, 70, 229], gapAfter: 3 });
  };

  // Title Block
  writeWrapped(guide.title, { size: 18, bold: true, color: [15, 23, 42], gapAfter: 3 });
  writeWrapped(
    `${guide.subject}  |  ${guide.durationOrLength}  |  ${guide.topics.length} Topics Detected`,
    { size: 9.5, color: [100, 116, 139], gapAfter: 1.5 }
  );
  writeWrapped(`Source: ${guide.sourceLabel}`, { size: 9, color: [100, 116, 139], gapAfter: 4 });

  // Executive Overview & Objectives
  writeSectionHeading('Executive Overview & Learning Objectives');
  writeWrapped(guide.revisionNotes.executiveSummary, { size: 10, gapAfter: 3 });
  if (guide.revisionNotes.learningObjectives.length > 0) {
    writeWrapped('Learning Objectives:', { size: 10, bold: true, gapAfter: 1.5 });
    for (const obj of guide.revisionNotes.learningObjectives) {
      writeWrapped(`• ${obj}`, { size: 9.5, indent: 4, gapAfter: 1.5 });
    }
  }

  // Topic Breakdown
  writeSectionHeading(`Topic Breakdown (${guide.topics.length} Topics)`);
  for (const topic of guide.topics) {
    ensureSpace(16);
    writeWrapped(
      `${String(topic.order).padStart(2, '0')}. ${topic.title}  [${topic.timestamp}]`,
      { size: 10.5, bold: true, color: [15, 23, 42], gapAfter: 1.5 }
    );
    writeWrapped(topic.summary, { size: 9.5, indent: 3, gapAfter: 1.5 });
    for (const sp of topic.subPoints) {
      writeWrapped(`- ${sp}`, { size: 9, indent: 6, color: [51, 65, 85], gapAfter: 1 });
    }
    if (topic.keyTerms.length > 0) {
      writeWrapped(`Key terms: ${topic.keyTerms.join(' · ')}`, {
        size: 8.5,
        bold: true,
        indent: 3,
        color: [79, 70, 229],
        gapAfter: 3.5,
      });
    }
  }

  // In-Depth Revision Notes
  if (guide.revisionNotes.sections.length > 0) {
    writeSectionHeading('In-Depth Revision Notes');
    guide.revisionNotes.sections.forEach((sec, idx) => {
      ensureSpace(16);
      writeWrapped(`${idx + 1}. ${sec.heading}`, {
        size: 11,
        bold: true,
        color: [15, 23, 42],
        gapAfter: 1.5,
      });
      writeWrapped(sec.explanation, { size: 9.5, gapAfter: 2 });
      for (const kp of sec.keyPoints) {
        writeWrapped(`• ${kp}`, { size: 9.2, indent: 4, gapAfter: 1.2 });
      }
      if (sec.example) {
        writeWrapped(`Real-World Example: ${sec.example}`, {
          size: 9,
          indent: 4,
          color: [71, 85, 105],
          gapAfter: 1.5,
        });
      }
      if (sec.formulaOrCode) {
        writeWrapped(`Formula / Code: ${sec.formulaOrCode}`, {
          size: 8.8,
          indent: 4,
          color: [30, 41, 59],
          gapAfter: 2.5,
        });
      }
    });
  }

  // Glossary
  if (guide.revisionNotes.definitions.length > 0) {
    writeSectionHeading('Key Definitions & Glossary');
    for (const def of guide.revisionNotes.definitions) {
      writeWrapped(`${def.term}: ${def.definition}`, { size: 9.5, gapAfter: 1 });
      if (def.context) {
        writeWrapped(`Context: ${def.context}`, {
          size: 8.8,
          indent: 4,
          color: [100, 116, 139],
          gapAfter: 2.5,
        });
      }
    }
  }

  // Cheat Sheet & Common Pitfalls
  if (guide.revisionNotes.cheatSheet.length > 0 || guide.revisionNotes.commonPitfalls.length > 0) {
    writeSectionHeading('Exam Quick-Recall Cheat Sheet & Common Pitfalls');
    if (guide.revisionNotes.cheatSheet.length > 0) {
      writeWrapped('Quick-Recall Cheat Sheet:', { size: 10, bold: true, gapAfter: 1.5 });
      guide.revisionNotes.cheatSheet.forEach((item, idx) => {
        writeWrapped(`${idx + 1}. ${item}`, { size: 9.2, indent: 4, gapAfter: 1.2 });
      });
    }
    if (guide.revisionNotes.commonPitfalls.length > 0) {
      y += 2;
      writeWrapped('Common Pitfalls & Exam Traps:', { size: 10, bold: true, gapAfter: 1.5 });
      for (const p of guide.revisionNotes.commonPitfalls) {
        writeWrapped(`• ${p}`, { size: 9.2, indent: 4, gapAfter: 1.2 });
      }
    }
  }

  // Personal Margin Notes
  if (marginNotes.length > 0) {
    writeSectionHeading('Personal Margin Notes');
    for (const n of marginNotes) {
      writeWrapped(n.sectionRef, { size: 10, bold: true, gapAfter: 1 });
      if (n.highlightText) {
        writeWrapped(`"${n.highlightText}"`, { size: 9, indent: 4, color: [100, 116, 139], gapAfter: 1 });
      }
      writeWrapped(n.content, { size: 9.5, indent: 4, gapAfter: 2.5 });
    }
  }

  // Practice Quiz + Answer Key
  writeSectionHeading(`Practice Quiz — Set #${guide.quizRound} (${guide.quiz.length} Questions & Answer Key)`);
  guide.quiz.forEach((q, idx) => {
    ensureSpace(22);
    writeWrapped(`${idx + 1}. ${q.question}`, {
      size: 10,
      bold: true,
      color: [15, 23, 42],
      gapAfter: 1.5,
    });
    q.options.forEach((opt, optIdx) => {
      writeWrapped(`${OPTION_LETTERS[optIdx]}. ${opt}`, { size: 9.2, indent: 5, gapAfter: 1 });
    });
    writeWrapped(
      `Answer: ${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]} — ${q.explanation}`,
      { size: 8.8, indent: 5, color: [5, 150, 105], gapAfter: 3.5 }
    );
  });

  // Add subtle page footer numbers
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(148, 163, 184);
    pdf.text(`Study Strategist  ·  Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - 9, {
      align: 'center',
    });
  }

  pdf.save(`${makeFileSlug(guide.title)}-study-guide.pdf`);
}

async function exportAsDocx(guide: StudyGuide, marginNotes: MarginNote[]): Promise<void> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      text: guide.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 160 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Subject: ', bold: true }),
        new TextRun(guide.subject),
        new TextRun({ text: '   |   Source: ', bold: true }),
        new TextRun(guide.sourceLabel),
        new TextRun({ text: '   |   Length: ', bold: true }),
        new TextRun(guide.durationOrLength),
      ],
      spacing: { after: 280 },
    }),
    new Paragraph({
      text: 'Executive Overview & Learning Objectives',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 200, after: 120 },
    }),
    new Paragraph({
      text: guide.revisionNotes.executiveSummary,
      spacing: { after: 160 },
    })
  );

  for (const obj of guide.revisionNotes.learningObjectives) {
    children.push(
      new Paragraph({
        text: obj,
        bullet: { level: 0 },
        spacing: { after: 80 },
      })
    );
  }

  children.push(
    new Paragraph({
      text: `Topic Breakdown (${guide.topics.length} Topics)`,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 260, after: 140 },
    })
  );

  for (const topic of guide.topics) {
    children.push(
      new Paragraph({
        text: `${String(topic.order).padStart(2, '0')}. ${topic.title} (${topic.timestamp})`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 80 },
      }),
      new Paragraph({
        text: topic.summary,
        spacing: { after: 80 },
      })
    );
    for (const sp of topic.subPoints) {
      children.push(
        new Paragraph({
          text: sp,
          bullet: { level: 0 },
          spacing: { after: 60 },
        })
      );
    }
    if (topic.keyTerms.length > 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: 'Key Terms: ', bold: true }),
            new TextRun(topic.keyTerms.join(' · ')),
          ],
          spacing: { after: 140 },
        })
      );
    }
  }

  if (guide.revisionNotes.sections.length > 0) {
    children.push(
      new Paragraph({
        text: 'In-Depth Revision Notes',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 140 },
      })
    );

    guide.revisionNotes.sections.forEach((sec, idx) => {
      children.push(
        new Paragraph({
          text: `${idx + 1}. ${sec.heading}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 80 },
        }),
        new Paragraph({
          text: sec.explanation,
          spacing: { after: 100 },
        })
      );
      for (const kp of sec.keyPoints) {
        children.push(
          new Paragraph({
            text: kp,
            bullet: { level: 0 },
            spacing: { after: 60 },
          })
        );
      }
      if (sec.example) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: 'Real-World Example: ', bold: true }),
              new TextRun(sec.example),
            ],
            spacing: { before: 60, after: 80 },
          })
        );
      }
      if (sec.formulaOrCode) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: 'Formula / Reference: ', bold: true }),
              new TextRun({ text: sec.formulaOrCode, font: 'Courier New' }),
            ],
            spacing: { after: 120 },
          })
        );
      }
    });
  }

  if (guide.revisionNotes.definitions.length > 0) {
    children.push(
      new Paragraph({
        text: 'Key Definitions & Glossary',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 140 },
      })
    );
    for (const def of guide.revisionNotes.definitions) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${def.term}: `, bold: true }),
            new TextRun(def.definition),
            ...(def.context
              ? [new TextRun({ text: ` (Context: ${def.context})`, italics: true })]
              : []),
          ],
          bullet: { level: 0 },
          spacing: { after: 80 },
        })
      );
    }
  }

  if (guide.revisionNotes.cheatSheet.length > 0) {
    children.push(
      new Paragraph({
        text: 'Exam Quick-Recall Cheat Sheet',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
      })
    );
    for (const item of guide.revisionNotes.cheatSheet) {
      children.push(new Paragraph({ text: item, bullet: { level: 0 }, spacing: { after: 70 } }));
    }
  }

  if (guide.revisionNotes.commonPitfalls.length > 0) {
    children.push(
      new Paragraph({
        text: 'Common Pitfalls & Exam Traps',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
      })
    );
    for (const item of guide.revisionNotes.commonPitfalls) {
      children.push(new Paragraph({ text: item, bullet: { level: 0 }, spacing: { after: 70 } }));
    }
  }

  if (marginNotes.length > 0) {
    children.push(
      new Paragraph({
        text: 'Personal Margin Notes',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 120 },
      })
    );
    for (const note of marginNotes) {
      children.push(
        new Paragraph({
          text: note.sectionRef,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 120, after: 60 },
        })
      );
      if (note.highlightText) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `"${note.highlightText}"`, italics: true })],
            spacing: { after: 60 },
          })
        );
      }
      children.push(new Paragraph({ text: note.content, spacing: { after: 100 } }));
    }
  }

  children.push(
    new Paragraph({
      text: `Practice Quiz — Set #${guide.quizRound} (${guide.quiz.length} Questions & Answer Key)`,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 260, after: 140 },
    })
  );

  guide.quiz.forEach((q, idx) => {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `${idx + 1}. ${q.question}`, bold: true })],
        spacing: { before: 140, after: 60 },
      })
    );
    q.options.forEach((opt, optIdx) => {
      children.push(
        new Paragraph({
          text: `${OPTION_LETTERS[optIdx]}. ${opt}`,
          indent: { left: 360 },
          spacing: { after: 40 },
        })
      );
    });
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Answer: ${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]} — `,
            bold: true,
          }),
          new TextRun(q.explanation),
        ],
        indent: { left: 360 },
        spacing: { after: 120 },
      })
    );
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${makeFileSlug(guide.title)}-study-guide.docx`);
}

export async function exportStudyGuide(
  guide: StudyGuide,
  format: ExportFormat,
  marginNotes: MarginNote[] = []
): Promise<void> {
  const slug = makeFileSlug(guide.title);
  if (format === 'pdf') {
    exportAsPdf(guide, marginNotes);
    return;
  }
  if (format === 'docx') {
    await exportAsDocx(guide, marginNotes);
    return;
  }
  if (format === 'md') {
    const md = buildMarkdown(guide, marginNotes);
    triggerDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${slug}-study-guide.md`);
    return;
  }
  const txt = buildPlainText(guide, marginNotes);
  triggerDownload(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `${slug}-study-guide.txt`);
}
