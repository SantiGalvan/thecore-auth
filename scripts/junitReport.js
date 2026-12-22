// Entità XML del reporter junit di vitest; &amp; per ultima, così "&amp;lt;" resta "&lt;".
const unescapeXml = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

// Conta i <testcase> uno per uno: la radice <testsuites> di vitest non porta l'attributo skipped.
// Un <failure> o un <error> nel testcase lo segna come fallito, un <skipped/> come saltato.
export const parseJunit = (xml) => {
  const counts = { passed: 0, failed: 0, skipped: 0 };
  const failures = [];
  for (const [, attributes, body = ''] of xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    if (/<(failure|error)\b/.test(body)) {
      counts.failed++;
      const attribute = (name) => unescapeXml(attributes.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '');
      failures.push(`${attribute('classname')} › ${attribute('name')}`);
    } else if (/<skipped\b/.test(body)) {
      counts.skipped++;
    } else {
      counts.passed++;
    }
  }
  return { counts, failures };
};
