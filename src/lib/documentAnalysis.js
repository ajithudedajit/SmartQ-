const moduleHeading = /^\s*(?:module|unit|chapter)\s*[-–:]?\s*(IV|III|II|V|I|[1-5])\b(?=[\s:–-]|$)/i;
const romanModules = { I: 1, II: 2, III: 3, IV: 4, V: 5 };

export function buildLocalDocument(pages, filename, subject, forcedModule) {
  const modules = new Map();
  let activeModule = forcedModule;
  const addSection = (number, heading, content, page) => {
    if (!content.trim()) return;
    if (!modules.has(number)) modules.set(number, []);
    modules.get(number).push({
      sectionId: 'local-' + number + '-' + page + '-' + modules.get(number).length,
      heading,
      content,
      sourcePages: [page],
      pageNumbers: [page],
    });
  };

  for (const page of pages) {
    let buffer = [];
    let heading = 'Page ' + page.pageNumber;
    for (const line of (page.text || '').split('\n')) {
      const match = forcedModule ? null : moduleHeading.exec(line);
      if (match) {
        addSection(activeModule || 1, heading, buffer.join('\n'), page.pageNumber);
        activeModule = romanModules[match[1].toUpperCase()] || Number(match[1]);
        heading = line.trim();
        buffer = [];
      }
      buffer.push(line);
    }
    addSection(activeModule || 1, heading, buffer.join('\n'), page.pageNumber);
  }

  const moduleList = [...modules].sort(([a], [b]) => a - b).map(([moduleNumber, sections]) => {
    const sourcePages = [...new Set(sections.flatMap(section => section.sourcePages))];
    const wordCount = sections.reduce((count, section) => count + section.content.trim().split(/\s+/).length, 0);
    return {
      moduleNumber,
      moduleTitle: 'Module ' + moduleNumber,
      title: 'Module ' + moduleNumber + ' Notes',
      sourcePages,
      pageNumbers: sourcePages,
      totalWords: wordCount,
      wordCount,
      sections,
      topics: [...new Set(sections.map(section => section.heading).filter(heading => !/^Page \d+$/.test(heading)))],
      ...(forcedModule ? { rawPages: pages } : {}),
    };
  });
  const availableModules = moduleList.map(module => module.moduleNumber);
  return {
    ...subject,
    subjectCode: subject.detectedSubjectCode,
    subjectName: subject.detectedSubjectName,
    documentTitle: filename,
    totalPages: pages.length,
    availableModules,
    missingModules: [1, 2, 3, 4, 5].filter(number => !availableModules.includes(number)),
    modules: moduleList,
  };
}

export function compareExtractionPages(backendPages, browserPages) {
  const browserByPage = new Map(browserPages.map(page => [page.pageNumber, page]));
  return backendPages.map(page => {
    const browserPage = browserByPage.get(page.pageNumber);
    const backendWords = page.wordCount ?? (page.text || '').trim().split(/\s+/).filter(Boolean).length;
    const browserWords = browserPage?.wordCount ?? null;
    return {
      pageNumber: page.pageNumber,
      backendWords,
      browserWords,
      matchingText: Boolean(browserPage) && (page.text || '').replace(/\s+/g, ' ').trim() ===
        (browserPage.text || '').replace(/\s+/g, ' ').trim(),
    };
  });
}
