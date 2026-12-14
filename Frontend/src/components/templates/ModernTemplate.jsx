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

const ModernTemplate = forwardRef(({ data, accentColor = '#1D2B3A' }, ref) => {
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
    <div ref={ref} className="resume-print-root w-[210mm] min-h-[297mm] bg-white p-10 print:block print:overflow-visible print:p-0 print:m-0 print:w-full print:max-w-none print:min-h-0 print:h-auto print:shadow-none print:rounded-none print:border-0 mx-auto shadow-sm font-sans text-[#1D2B3A] box-border">
      <div
        className="text-[#FCFAF6] p-8 rounded-xl mb-6 break-inside-avoid"
        style={{
          backgroundColor: accentColor,
          printColorAdjust: 'exact',
          WebkitPrintColorAdjust: 'exact',
        }}
      >
        <h1 className="text-4xl font-bold uppercase tracking-wide break-words [overflow-wrap:anywhere]">{candidateName}</h1>
        <p className="text-lg mt-2 opacity-90 break-words [overflow-wrap:anywhere]">{candidateTitle}</p>
        {(candidateEmail || candidatePhone || candidateLocation) && (
          <div className="flex flex-wrap gap-4 mt-4 text-sm opacity-80">
            {candidateEmail && <span className="break-words [overflow-wrap:anywhere]">Email: {candidateEmail}</span>}
            {candidatePhone && <span className="break-words [overflow-wrap:anywhere]">Phone: {candidatePhone}</span>}
            {candidateLocation && <span className="break-words [overflow-wrap:anywhere]">{candidateLocation}</span>}
          </div>
        )}
      </div>

      <div className="space-y-6 print:block">
        {candidateBio && (
          <section className="mb-6">
            <h2
              className="text-xl font-bold border-b-2 mb-4 pb-1 uppercase tracking-wider break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Professional Summary
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{candidateBio}</p>
          </section>
        )}

        {hasExperience && (
          <section className="mb-6">
            <h2
              className="text-xl font-bold border-b-2 mb-4 pb-1 uppercase tracking-wider break-after-avoid"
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
                    <h3 className="font-bold text-base break-words [overflow-wrap:anywhere]">{roleTitle}</h3>
                    {(company || duration) && (
                      <p className="text-xs text-gray-500 font-semibold mb-2 break-words [overflow-wrap:anywhere]">
                        {company}{company && duration ? ` | ${duration}` : duration}
                      </p>
                    )}
                    {description && (
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{description}</p>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{experienceList}</p>
            )}
          </section>
        )}

        {hasEducation && (
          <section className="mb-6">
            <h2
              className="text-xl font-bold border-b-2 mb-4 pb-1 uppercase tracking-wider break-after-avoid"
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
                    <h3 className="font-bold text-base break-words [overflow-wrap:anywhere]">{degree}</h3>
                    {(institution || year) && (
                      <p className="text-sm text-gray-700 break-words [overflow-wrap:anywhere]">
                        {institution}{institution && year ? ` | ${year}` : year}
                      </p>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{educationList}</p>
            )}
          </section>
        )}

        {skillsList.length > 0 && (
          <section className="mb-6">
            <h2
              className="text-xl font-bold border-b-2 mb-4 pb-1 uppercase tracking-wider break-after-avoid"
              style={{
                borderColor: accentColor,
                color: accentColor,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              Core Skills
            </h2>
            <div className="flex flex-wrap gap-2 print:block">
              {skillsList.map((skill) => (
                <span key={skill} className="bg-[#FCFAF6] border border-[#E5E1D8] text-[#1D2B3A] px-3 py-1.5 rounded-md text-sm font-medium break-words [overflow-wrap:anywhere] max-w-full break-inside-avoid print:inline-block print:mr-2 print:mb-2">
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

export default ModernTemplate;
