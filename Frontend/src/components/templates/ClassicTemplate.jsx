import React, { forwardRef } from 'react';

const parseSkillsList = (rawSkills) => {
  let candidateList = [];
  if (Array.isArray(rawSkills)) {
    candidateList = rawSkills;
  } else if (typeof rawSkills === 'string') {
    const trimmed = rawSkills.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          candidateList = parsed;
        } else {
          candidateList = trimmed.split(',');
        }
      } catch {
        candidateList = trimmed.split(',');
      }
    }
  }

  const seenLower = new Set();
  const normalized = [];
  for (const entry of candidateList) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seenLower.has(lower)) continue;
    seenLower.add(lower);
    normalized.push(trimmed);
  }
  return normalized;
};

const parseSectionList = (rawSection) => {
  if (Array.isArray(rawSection)) {
    return rawSection.filter((item) => item && typeof item === 'object');
  }
  if (typeof rawSection === 'string') {
    const trimmed = rawSection.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item === 'object');
      }
    } catch {}
    return trimmed;
  }
  return null;
};

const ClassicTemplate = forwardRef(({ data, accentColor = '#1D2B3A' }, ref) => {
  if (!data || typeof data !== 'object') return null;

  const skillsList = parseSkillsList(data.skills);
  const experienceList = parseSectionList(data.experience);
  const educationList = parseSectionList(data.education);

  const hasExperience = Array.isArray(experienceList)
    ? experienceList.length > 0
    : Boolean(typeof experienceList === 'string' && experienceList.trim());
  const hasEducation = Array.isArray(educationList)
    ? educationList.length > 0
    : Boolean(typeof educationList === 'string' && educationList.trim());

  const candidateName = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Candidate Name';
  const candidateTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Professional Title';
  const candidateEmail = typeof data.email === 'string' ? data.email.trim() : '';
  const candidatePhone = typeof data.phone === 'string' ? data.phone.trim() : '';
  const candidateLocation = typeof data.location === 'string' ? data.location.trim() : '';
  const candidateBio = typeof data.bio === 'string' ? data.bio.trim() : '';

  return (
    <div ref={ref} className="resume-print-root w-[210mm] min-h-[297mm] bg-white p-10 print:block print:overflow-visible print:p-0 print:m-0 print:w-full print:max-w-none print:min-h-0 print:h-auto print:shadow-none print:rounded-none print:border-0 mx-auto shadow-sm font-[Georgia,'Times_New_Roman',serif] text-[#1D2B3A] box-border">
      <div
        className="text-center pb-6 border-b-2 mb-6 break-inside-avoid"
        style={{
          borderColor: accentColor,
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      >
        <h1 className="text-4xl font-bold tracking-tight text-[#1D2B3A] uppercase font-[Georgia,'Times_New_Roman',serif] break-words [overflow-wrap:anywhere]">
          {candidateName}
        </h1>
        <p
          className="text-base font-sans font-medium tracking-widest uppercase mt-2 break-words [overflow-wrap:anywhere]"
          style={{ color: accentColor }}
        >
          {candidateTitle}
        </p>
        {(candidateEmail || candidatePhone || candidateLocation) && (
          <div className="flex justify-center flex-wrap items-center gap-3 mt-4 text-xs font-sans text-gray-600">
            {candidateEmail && <span className="break-words [overflow-wrap:anywhere]">Email: {candidateEmail}</span>}
            {candidateEmail && candidatePhone && <span>&bull;</span>}
            {candidatePhone && <span className="break-words [overflow-wrap:anywhere]">Phone: {candidatePhone}</span>}
            {(candidateEmail || candidatePhone) && candidateLocation && <span>&bull;</span>}
            {candidateLocation && <span className="break-words [overflow-wrap:anywhere]">{candidateLocation}</span>}
          </div>
        )}
      </div>

      <div className="space-y-6 print:block">
        {candidateBio && (
          <section className="mb-6">
            <h2
              className="text-base font-bold uppercase tracking-wider border-b pb-1.5 mb-3 font-[Georgia,'Times_New_Roman',serif] break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Professional Summary
            </h2>
            <p className="text-sm font-sans text-gray-700 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {candidateBio}
            </p>
          </section>
        )}

        {hasExperience && (
          <section className="mb-6">
            <h2
              className="text-base font-bold uppercase tracking-wider border-b pb-1.5 mb-3 font-[Georgia,'Times_New_Roman',serif] break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Work Experience
            </h2>
            {Array.isArray(experienceList) ? (
              experienceList.map((exp, i) => {
                const roleTitle = typeof exp.role === 'string' && exp.role.trim()
                  ? exp.role.trim()
                  : typeof exp.title === 'string' && exp.title.trim()
                    ? exp.title.trim()
                    : 'Experience Role';
                const company = typeof exp.company === 'string' ? exp.company.trim() : '';
                const duration = typeof exp.duration === 'string' ? exp.duration.trim() : '';
                const description = typeof exp.description === 'string' ? exp.description.trim() : '';

                return (
                  <div key={`${roleTitle}-${company}-${duration}-${i}`} className="mb-4 break-inside-avoid">
                    <div className="flex justify-between items-baseline gap-3">
                      <h3 className="font-bold font-sans text-sm text-[#1D2B3A] min-w-0 break-words [overflow-wrap:anywhere]">{roleTitle}</h3>
                      {duration && <span className="text-xs font-sans text-gray-500 shrink-0">{duration}</span>}
                    </div>
                    {company && (
                      <p className="text-xs font-sans font-medium mb-1.5 break-words [overflow-wrap:anywhere]" style={{ color: accentColor }}>{company}</p>
                    )}
                    {description && (
                      <p className="text-sm font-sans text-gray-700 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{description}</p>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm font-sans text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{experienceList}</p>
            )}
          </section>
        )}

        {hasEducation && (
          <section className="mb-6">
            <h2
              className="text-base font-bold uppercase tracking-wider border-b pb-1.5 mb-3 font-[Georgia,'Times_New_Roman',serif] break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Education
            </h2>
            {Array.isArray(educationList) ? (
              educationList.map((edu, i) => {
                const degree = typeof edu.degree === 'string' && edu.degree.trim() ? edu.degree.trim() : 'Academic Credential';
                const institution = typeof edu.institution === 'string' ? edu.institution.trim() : '';
                const year = typeof edu.year === 'string' ? edu.year.trim() : '';

                return (
                  <div key={`${degree}-${institution}-${year}-${i}`} className="mb-3 break-inside-avoid">
                    <div className="flex justify-between items-baseline gap-3">
                      <h3 className="font-bold font-sans text-sm text-[#1D2B3A] min-w-0 break-words [overflow-wrap:anywhere]">{degree}</h3>
                      {year && <span className="text-xs font-sans text-gray-500 shrink-0">{year}</span>}
                    </div>
                    {institution && (
                      <p className="text-sm font-sans text-gray-700 break-words [overflow-wrap:anywhere]">{institution}</p>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm font-sans text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{educationList}</p>
            )}
          </section>
        )}

        {skillsList.length > 0 && (
          <section className="mb-6">
            <h2
              className="text-base font-bold uppercase tracking-wider border-b pb-1.5 mb-3 font-[Georgia,'Times_New_Roman',serif] break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Key Expertise &amp; Skills
            </h2>
            <div className="flex flex-wrap gap-2 pt-1 font-sans print:block">
              {skillsList.map((skill) => (
                <span
                  key={skill}
                  className="bg-[#F3EFE9] border border-[#E5E1D8] text-[#1D2B3A] px-3 py-1 rounded text-xs font-medium break-words [overflow-wrap:anywhere] max-w-full break-inside-avoid print:inline-block print:mr-2 print:mb-2"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
});

export default ClassicTemplate;
