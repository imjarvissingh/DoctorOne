// Reads openly licensed condition text. Everything produced here is a draft: it is not public until
// a clinician approves it.
import { XMLParser } from 'fast-xml-parser';
import { slug } from './hospitals.mjs';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (text) =>
  text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') return ENTITIES[entity.toLowerCase()] ?? match;
    const code = entity[1] === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return Number.isInteger(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

/** Plain text only: links, images and embedded third-party markup are dropped. */
export function plainText(html) {
  return decode(
    decode(html)
      .replace(/<(script|style|figure|iframe|object)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/(p|li|h\d|ul|ol|div)>|<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]*>/g, ''),
  )
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/** MedlinePlus health topic XML. Only the NLM summary is taken, not the linked sites. */
export function parseMedlinePlus(xml) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    isArray: (name) => name === 'health-topic',
    stopNodes: ['health-topics.health-topic.full-summary'],
    processEntities: false,
  });
  const topics = parser.parse(xml)?.['health-topics']?.['health-topic'] ?? [];
  return topics
    .filter((t) => t.language === 'English')
    .map((t) => ({
      slug: slug(decode(String(t.title))),
      title: decode(String(t.title)).slice(0, 200),
      body: plainText(String(t['full-summary'] ?? '')),
      sourceUrl: /^https:\/\/medlineplus\.gov\//.test(t.url) ? t.url : null,
      licence: 'MedlinePlus health topic summary (United States public domain)',
      attribution: 'Source: MedlinePlus, National Library of Medicine.',
    }))
    .filter((t) => t.slug && t.body);
}

/** Disease Ontology OBO terms that have a definition and are not obsolete. */
export function parseDiseaseOntology(obo) {
  return obo
    .split(/\n\s*\n(?=\[)/)
    .filter((block) => block.startsWith('[Term]'))
    .map((block) => {
      const field = (name) => new RegExp(`^${name}: (.*)$`, 'm').exec(block)?.[1];
      const definition = /^def: "((?:[^"\\]|\\.)*)"/m.exec(block)?.[1]?.replace(/\\(.)/g, '$1');
      const name = field('name');
      if (!name || !definition || field('is_obsolete') === 'true') return null;
      const id = field('id');
      return {
        // The term number comes first, so two long names cannot be cut down to the same slug.
        slug: slug(`doid ${id?.replace(/^DOID:/, '') ?? ''} ${name}`),
        title: name.slice(0, 200),
        body: definition,
        sourceUrl: id ? `https://disease-ontology.org/term/${encodeURIComponent(id)}` : null,
        licence: 'CC0 1.0 (Disease Ontology)',
        attribution: 'Source: Disease Ontology (CC0 1.0).',
      };
    })
    .filter((t) => t?.slug);
}
