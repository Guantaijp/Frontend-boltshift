import type { LucideIcon } from 'lucide-react';
import {
  Award, BadgeDollarSign, BarChart3, Columns, GalleryHorizontalEnd, HelpCircle, LayoutGrid, Mail, Megaphone, Package,
  Image, ListOrdered, MapPin, PanelTop, PlayCircle, Quote, Search, SeparatorHorizontal, ShoppingBag, Store, Type, Users,
} from 'lucide-react';
import type { Block, BlockType, ShopSectionKey } from '../components/blocks/types';

/**
 * Admin → Content page builder: what each section type is called, the fields it has,
 * and the ready-made templates. The storefront renders them in components/blocks/PageBlocks.tsx.
 */

type Obj = Record<string, unknown>;

interface FieldBase {
  key: string;
  label: string;
  hint?: string;
  /** Only shown when this returns true for the section (or list item). */
  showIf?: (v: Obj) => boolean;
}
export type FieldDef = FieldBase & (
  | { kind: 'text'; max?: number; placeholder?: string }
  | { kind: 'textarea'; max?: number; rows?: number; placeholder?: string }
  | { kind: 'markdown'; rows?: number }
  | { kind: 'image' }
  | { kind: 'link'; placeholder?: string }
  | { kind: 'icon' }
  | { kind: 'select'; options: [string | number, string][] }
  | { kind: 'segmented'; options: [string | number, string][] }
  | { kind: 'toggle' }
  | { kind: 'number'; min: number; max: number }
  | { kind: 'category' }
  | { kind: 'faqGroup' }
  /** Items from the catalogue: several (ids, in order) or one (a single id, 0 = none). */
  | { kind: 'products'; multiple: boolean }
  | { kind: 'list'; itemLabel: string; titleKey: string; fields: FieldDef[]; newItem: () => Obj; max?: number }
);

export type BlockGroup = 'Headers' | 'Content' | 'Social proof' | 'Conversion' | 'Shop' | 'Layout';

export interface BlockDef {
  type: BlockType;
  label: string;
  description: string;
  icon: LucideIcon;
  group: BlockGroup;
  fields: FieldDef[];
  create: () => Block;
  /** One line for the collapsed section card. */
  summary: (b: Obj) => string;
}

export const newBlockId = (type: string) => `${type}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const BG: FieldDef = {
  key: 'background', label: 'Background', kind: 'segmented',
  options: [['none', 'None'], ['light', 'Grey'], ['tint', 'Tint'], ['brand', 'Brand'], ['dark', 'Dark']],
};
const HEADING: FieldDef = { key: 'heading', label: 'Heading', kind: 'text', max: 160 };
const INTRO: FieldDef = { key: 'text', label: 'Intro', kind: 'textarea', max: 600, rows: 2 };
const COLUMNS: FieldDef = { key: 'columns', label: 'Columns', kind: 'segmented', options: [[2, '2'], [3, '3'], [4, '4']] };
const str = (v: unknown) => (typeof v === 'string' ? v : '');
/** A listings grid with hand-picked items. */
const picked = (b: Obj) => Array.isArray(b.productIds) && b.productIds.length > 0;
const count = (v: unknown, word: string) => {
  const n = Array.isArray(v) ? v.length : 0;
  return `${n} ${word}${n === 1 ? '' : 's'}`;
};

const SHOP_SECTIONS: [ShopSectionKey, string][] = [
  ['categories', 'Popular categories'],
  ['hot', 'Hot deals (flash deal countdown)'],
  ['featured', 'Featured products'],
  ['special', 'Special offer'],
  ['trending', 'Trending'],
  ['popular', 'Popular products (best sellers)'],
  ['brands', 'Top brands'],
];

/** Omit for each member of a union (plain Omit merges them). */
type NewBlock = Block extends infer T ? (T extends Block ? Omit<T, 'id' | 'hidden'> : never) : never;
const mk = (b: NewBlock) => ({ id: newBlockId(b.type), hidden: false, ...b }) as Block;

export const BLOCKS: BlockDef[] = [
  // ---------------------------------------------------------------- Headers
  {
    type: 'hero', label: 'Hero', group: 'Headers', icon: PanelTop,
    description: 'The big headline at the top of a page, with buttons and an optional image.',
    fields: [
      { key: 'style', label: 'Style', kind: 'select', options: [['simple', 'Simple page title'], ['banner', 'Coloured banner'], ['centered', 'Centred headline'], ['split', 'Text with image beside it'], ['cover', 'Text over a photo']] },
      { key: 'eyebrow', label: 'Small label above', kind: 'text', max: 80, placeholder: 'Welcome to {{storeName}}' },
      { key: 'heading', label: 'Headline', kind: 'text', max: 160 },
      { key: 'text', label: 'Text', kind: 'textarea', max: 600, rows: 3 },
      { key: 'image', label: 'Image', kind: 'image', showIf: (b) => ['centered', 'split', 'cover'].includes(str(b.style)), hint: 'For “Text over a photo”, a wide photo at least 1600 px across works best.' },
      { key: 'buttonLabel', label: 'Button', kind: 'text', max: 40, placeholder: 'Shop now' },
      { key: 'buttonLink', label: 'Button link', kind: 'link', showIf: (b) => !!str(b.buttonLabel) },
      { key: 'secondaryLabel', label: 'Second button', kind: 'text', max: 40, placeholder: 'Learn more' },
      { key: 'secondaryLink', label: 'Second button link', kind: 'link', showIf: (b) => !!str(b.secondaryLabel) },
      { key: 'align', label: 'Alignment', kind: 'segmented', options: [['left', 'Left'], ['center', 'Centre']], showIf: (b) => ['simple', 'banner', 'cover'].includes(str(b.style)) },
      { ...BG, showIf: (b) => ['centered', 'split'].includes(str(b.style)) },
    ],
    create: () => mk({ type: 'hero', style: 'centered', eyebrow: '', heading: 'A clear headline about what you offer', text: 'One or two sentences on why people should choose {{storeName}}.', buttonLabel: 'Get started', buttonLink: '/contact', secondaryLabel: '', secondaryLink: '', image: '', align: 'left', background: 'none' }),
    summary: (b) => str(b.heading) || 'No headline',
  },
  // ---------------------------------------------------------------- Content
  {
    type: 'text', label: 'Text', group: 'Content', icon: Type,
    description: 'Paragraphs, headings, lists and tables. Turn on the page menu for policies.',
    fields: [
      { key: 'heading', label: 'Heading (optional)', kind: 'text', max: 160 },
      { key: 'body', label: 'Text', kind: 'markdown', rows: 14 },
      { key: 'toc', label: '“On this page” menu from the ## headings', kind: 'toggle', hint: 'Good for terms and policies.' },
      { key: 'showUpdated', label: 'Show the “Last updated” date', kind: 'toggle' },
      { key: 'width', label: 'Width', kind: 'segmented', options: [['narrow', 'Easy reading'], ['wide', 'Full width']], showIf: (b) => !b.toc },
      { ...BG, showIf: (b) => !b.toc },
    ],
    create: () => mk({ type: 'text', heading: '', body: 'Write your text here. Leave a blank line between paragraphs.\n\n## A section heading\n\n- A list item\n- Another item', toc: false, showUpdated: false, width: 'narrow', background: 'none' }),
    summary: (b) => str(b.heading) || str(b.body).replace(/[#*>\-|[\]()]/g, '').trim().slice(0, 80) || 'Empty',
  },
  {
    type: 'imageText', label: 'Image and text', group: 'Content', icon: Columns,
    description: 'A photo beside a heading, text and a button. Good for “About us” or a product story.',
    fields: [
      { key: 'eyebrow', label: 'Small label above', kind: 'text', max: 80 },
      HEADING,
      { key: 'body', label: 'Text', kind: 'markdown', rows: 6 },
      { key: 'image', label: 'Image', kind: 'image' },
      { key: 'imageSide', label: 'Image on the', kind: 'segmented', options: [['right', 'Right'], ['left', 'Left']] },
      { key: 'buttonLabel', label: 'Button', kind: 'text', max: 40 },
      { key: 'buttonLink', label: 'Button link', kind: 'link', showIf: (b) => !!str(b.buttonLabel) },
      BG,
    ],
    create: () => mk({ type: 'imageText', eyebrow: 'Our story', heading: 'Built for people like you', body: 'Tell visitors who you are, what you do and what makes you different.', image: '', imageSide: 'right', buttonLabel: '', buttonLink: '', background: 'none' }),
    summary: (b) => str(b.heading) || 'No heading',
  },
  {
    type: 'image', label: 'Wide photo', group: 'Content', icon: Image,
    description: 'One big photo across the page, with an optional caption.',
    fields: [
      { key: 'image', label: 'Photo', kind: 'image' },
      { key: 'caption', label: 'Caption', kind: 'text', max: 200 },
      { key: 'width', label: 'Size', kind: 'segmented', options: [['wide', 'Wide'], ['full', 'Edge to edge']] },
      { key: 'link', label: 'Link (optional)', kind: 'link' },
      { ...BG, showIf: (b) => b.width !== 'full' },
    ],
    create: () => mk({ type: 'image', image: '', caption: '', width: 'wide', link: '', background: 'none' }),
    summary: (b) => str(b.caption) || (str(b.image) ? 'Photo' : 'No photo yet'),
  },
  {
    type: 'steps', label: 'Steps', group: 'Content', icon: ListOrdered,
    description: 'Numbered steps: how it works, your process, a timeline or your history.',
    fields: [
      HEADING, INTRO,
      {
        key: 'items', label: 'Steps', kind: 'list', itemLabel: 'step', titleKey: 'title', max: 8,
        newItem: () => ({ title: 'New step', text: '' }),
        fields: [{ key: 'title', label: 'Title', kind: 'text', max: 80 }, { key: 'text', label: 'Text', kind: 'textarea', max: 400, rows: 2 }],
      },
      BG,
    ],
    create: () => mk({ type: 'steps', heading: 'How it works', text: '', background: 'none', items: [{ title: 'Tell us what you need', text: 'Describe the first step.' }, { title: 'We get to work', text: 'Describe the second step.' }, { title: 'You enjoy the result', text: 'Describe the third step.' }] }),
    summary: (b) => `${str(b.heading) || 'Steps'} · ${count(b.items, 'step')}`,
  },
  {
    type: 'columns', label: 'Text columns', group: 'Content', icon: Columns,
    description: 'Two or three columns of text side by side: mission and vision, locations, departments.',
    fields: [
      HEADING,
      {
        key: 'columns', label: 'Columns', kind: 'list', itemLabel: 'column', titleKey: 'heading', max: 3,
        newItem: () => ({ heading: 'New column', body: '' }),
        fields: [{ key: 'heading', label: 'Heading', kind: 'text', max: 80 }, { key: 'body', label: 'Text', kind: 'markdown', rows: 5 }],
      },
      BG,
    ],
    create: () => mk({ type: 'columns', heading: '', background: 'none', columns: [{ heading: 'Our mission', body: 'What you do every day, and for whom.' }, { heading: 'Our vision', body: 'The future you are working towards.' }] }),
    summary: (b) => (Array.isArray(b.columns) ? (b.columns as Obj[]).map((c) => str(c.heading)).filter(Boolean).join(' · ') : '') || count(b.columns, 'column'),
  },
  {
    type: 'map', label: 'Map', group: 'Conversion', icon: MapPin,
    description: 'A Google map so visitors can find you.',
    fields: [HEADING, INTRO, { key: 'address', label: 'Address', kind: 'text', max: 300, hint: 'Leave empty to use the address in Settings → Store.' }, BG],
    create: () => mk({ type: 'map', heading: 'Find us', text: '', address: '', background: 'none' }),
    summary: (b) => str(b.address) || 'Store address',
  },
  {
    type: 'features', label: 'Features / services', group: 'Content', icon: LayoutGrid,
    description: 'A grid of short points with an icon: services, benefits, reasons to choose you.',
    fields: [
      HEADING, INTRO, COLUMNS,
      { key: 'style', label: 'Look', kind: 'segmented', options: [['cards', 'Cards'], ['plain', 'Plain']] },
      { key: 'align', label: 'Alignment', kind: 'segmented', options: [['left', 'Left'], ['center', 'Centre']] },
      {
        key: 'items', label: 'Items', kind: 'list', itemLabel: 'item', titleKey: 'title', max: 12,
        newItem: () => ({ icon: '⭐', title: 'New item', text: '', link: '' }),
        fields: [
          { key: 'icon', label: 'Icon', kind: 'icon' },
          { key: 'title', label: 'Title', kind: 'text', max: 80 },
          { key: 'text', label: 'Text', kind: 'textarea', max: 400, rows: 2 },
          { key: 'link', label: 'Link (optional)', kind: 'link' },
        ],
      },
      BG,
    ],
    create: () => mk({
      type: 'features', heading: 'What we offer', text: '', columns: 3, style: 'cards', align: 'left', background: 'none',
      items: [
        { icon: '🚀', title: 'Fast', text: 'Explain the first benefit in a sentence.', link: '' },
        { icon: '🛡️', title: 'Reliable', text: 'Explain the second benefit in a sentence.', link: '' },
        { icon: '💬', title: 'Supportive', text: 'Explain the third benefit in a sentence.', link: '' },
      ],
    }),
    summary: (b) => `${str(b.heading) || 'Features'} · ${count(b.items, 'item')}`,
  },
  {
    type: 'gallery', label: 'Gallery', group: 'Content', icon: GalleryHorizontalEnd,
    description: 'A grid of photos: your work, your space, your menu.',
    fields: [
      HEADING, INTRO, COLUMNS,
      {
        key: 'items', label: 'Photos', kind: 'list', itemLabel: 'photo', titleKey: 'caption', max: 24,
        newItem: () => ({ image: '', caption: '', link: '' }),
        fields: [
          { key: 'image', label: 'Photo', kind: 'image' },
          { key: 'caption', label: 'Caption', kind: 'text', max: 140 },
          { key: 'link', label: 'Link (optional)', kind: 'link' },
        ],
      },
      BG,
    ],
    create: () => mk({ type: 'gallery', heading: 'Gallery', text: '', columns: 3, background: 'none', items: [{ image: '', caption: '', link: '' }, { image: '', caption: '', link: '' }, { image: '', caption: '', link: '' }] }),
    summary: (b) => `${str(b.heading) || 'Gallery'} · ${count(b.items, 'photo')}`,
  },
  {
    type: 'video', label: 'Video', group: 'Content', icon: PlayCircle,
    description: 'A YouTube or Vimeo video.',
    fields: [HEADING, INTRO, { key: 'videoUrl', label: 'YouTube or Vimeo link', kind: 'text', max: 300, placeholder: 'https://www.youtube.com/watch?v=…' }, BG],
    create: () => mk({ type: 'video', heading: 'See it in action', text: '', videoUrl: '', background: 'none' }),
    summary: (b) => str(b.videoUrl) || 'No video yet',
  },
  {
    type: 'faq', label: 'Questions', group: 'Content', icon: HelpCircle,
    description: 'Questions and answers that open on click: from the FAQs tab, or written here.',
    fields: [
      HEADING, INTRO,
      { key: 'source', label: 'Questions from', kind: 'segmented', options: [['help', 'FAQs tab'], ['custom', 'Written here']] },
      { key: 'group', label: 'FAQ section', kind: 'faqGroup', showIf: (b) => b.source === 'help' },
      {
        key: 'items', label: 'Questions', kind: 'list', itemLabel: 'question', titleKey: 'question', max: 40, showIf: (b) => b.source === 'custom',
        newItem: () => ({ question: '', answer: '' }),
        fields: [
          { key: 'question', label: 'Question', kind: 'text', max: 200 },
          { key: 'answer', label: 'Answer', kind: 'textarea', max: 2000, rows: 3 },
        ],
      },
      BG,
    ],
    create: () => mk({ type: 'faq', heading: 'Frequently asked questions', text: '', source: 'custom', group: '', background: 'none', items: [{ question: 'How do I get started?', answer: 'Answer the question in a sentence or two.' }, { question: 'How much does it cost?', answer: 'Answer the question in a sentence or two.' }] }),
    summary: (b) => (b.source === 'help' ? `From the FAQs tab${str(b.group) ? ` · ${str(b.group)}` : ''}` : count(b.items, 'question')),
  },
  // ---------------------------------------------------------------- Social proof
  {
    type: 'stats', label: 'Numbers', group: 'Social proof', icon: BarChart3,
    description: 'Big numbers that build trust: customers, years, locations.',
    fields: [
      HEADING, INTRO,
      {
        key: 'items', label: 'Numbers', kind: 'list', itemLabel: 'number', titleKey: 'value', max: 8,
        newItem: () => ({ value: '100+', label: 'Something to count' }),
        fields: [{ key: 'value', label: 'Number', kind: 'text', max: 20 }, { key: 'label', label: 'Label', kind: 'text', max: 80 }],
      },
      BG,
    ],
    create: () => mk({ type: 'stats', heading: '', text: '', background: 'tint', items: [{ value: '10K+', label: 'Happy customers' }, { value: '12', label: 'Years in business' }, { value: '47', label: 'Counties served' }, { value: '24/7', label: 'Support' }] }),
    summary: (b) => (Array.isArray(b.items) ? (b.items as Obj[]).map((i) => str(i.value)).join(' · ') : '') || 'No numbers',
  },
  {
    type: 'testimonials', label: 'Testimonials', group: 'Social proof', icon: Quote,
    description: 'What customers say about you.',
    fields: [
      HEADING, INTRO,
      {
        key: 'items', label: 'Testimonials', kind: 'list', itemLabel: 'testimonial', titleKey: 'name', max: 12,
        newItem: () => ({ quote: '', name: '', role: '', avatar: '', rating: 5 }),
        fields: [
          { key: 'quote', label: 'Quote', kind: 'textarea', max: 600, rows: 3 },
          { key: 'name', label: 'Name', kind: 'text', max: 80 },
          { key: 'role', label: 'Role or company', kind: 'text', max: 80 },
          { key: 'rating', label: 'Stars', kind: 'select', options: [[0, 'None'], [5, '★★★★★'], [4, '★★★★']] },
          { key: 'avatar', label: 'Photo (optional)', kind: 'image' },
        ],
      },
      BG,
    ],
    create: () => mk({ type: 'testimonials', heading: 'What our customers say', text: '', background: 'light', items: [{ quote: 'Replace this with a real quote from a happy customer.', name: 'Customer name', role: 'City or company', avatar: '', rating: 5 }, { quote: 'Replace this with another real quote.', name: 'Customer name', role: 'City or company', avatar: '', rating: 5 }, { quote: 'Short, specific quotes are the most convincing.', name: 'Customer name', role: 'City or company', avatar: '', rating: 5 }] }),
    summary: (b) => `${str(b.heading) || 'Testimonials'} · ${count(b.items, 'quote')}`,
  },
  {
    type: 'logos', label: 'Logos', group: 'Social proof', icon: Award,
    description: 'Clients, partners, brands you stock or press that featured you.',
    fields: [
      { key: 'heading', label: 'Label', kind: 'text', max: 120, placeholder: 'Trusted by' },
      {
        key: 'items', label: 'Logos', kind: 'list', itemLabel: 'logo', titleKey: 'name', max: 24,
        newItem: () => ({ logo: '', name: '', link: '' }),
        fields: [
          { key: 'logo', label: 'Logo', kind: 'image' },
          { key: 'name', label: 'Name', kind: 'text', max: 80, hint: 'Shown as text when there’s no logo.' },
          { key: 'link', label: 'Link (optional)', kind: 'link' },
        ],
      },
      BG,
    ],
    create: () => mk({ type: 'logos', heading: 'Trusted by', background: 'none', items: [{ logo: '', name: 'Partner one', link: '' }, { logo: '', name: 'Partner two', link: '' }, { logo: '', name: 'Partner three', link: '' }, { logo: '', name: 'Partner four', link: '' }] }),
    summary: (b) => count(b.items, 'logo'),
  },
  {
    type: 'team', label: 'Team', group: 'Social proof', icon: Users,
    description: 'The people behind the business.',
    fields: [
      HEADING, INTRO,
      {
        key: 'members', label: 'People', kind: 'list', itemLabel: 'person', titleKey: 'name', max: 24,
        newItem: () => ({ name: '', role: '', photo: '', bio: '' }),
        fields: [
          { key: 'photo', label: 'Photo', kind: 'image' },
          { key: 'name', label: 'Name', kind: 'text', max: 80 },
          { key: 'role', label: 'Role', kind: 'text', max: 80 },
          { key: 'bio', label: 'Short bio', kind: 'textarea', max: 400, rows: 2 },
        ],
      },
      BG,
    ],
    create: () => mk({ type: 'team', heading: 'Meet the team', text: '', background: 'none', members: [{ name: 'Full name', role: 'Founder', photo: '', bio: '' }, { name: 'Full name', role: 'Operations', photo: '', bio: '' }, { name: 'Full name', role: 'Customer care', photo: '', bio: '' }] }),
    summary: (b) => `${str(b.heading) || 'Team'} · ${count(b.members, 'person')}`.replace('persons', 'people'),
  },
  // ---------------------------------------------------------------- Conversion
  {
    type: 'cta', label: 'Call to action', group: 'Conversion', icon: Megaphone,
    description: 'A bold strip asking visitors to do one thing: buy, book, call, sign up.',
    fields: [
      HEADING, { key: 'text', label: 'Text', kind: 'textarea', max: 400, rows: 2 },
      { key: 'buttonLabel', label: 'Button', kind: 'text', max: 40 },
      { key: 'buttonLink', label: 'Button link', kind: 'link' },
      { key: 'secondaryLabel', label: 'Second button', kind: 'text', max: 40 },
      { key: 'secondaryLink', label: 'Second button link', kind: 'link', showIf: (b) => !!str(b.secondaryLabel) },
      { ...BG, options: [['brand', 'Brand'], ['dark', 'Dark'], ['tint', 'Tint'], ['light', 'Grey']] },
    ],
    create: () => mk({ type: 'cta', heading: 'Ready to get started?', text: 'Tell visitors what happens when they click.', buttonLabel: 'Contact us', buttonLink: '/contact', secondaryLabel: '', secondaryLink: '', background: 'brand' }),
    summary: (b) => str(b.heading) || 'No heading',
  },
  {
    type: 'pricing', label: 'Pricing', group: 'Conversion', icon: BadgeDollarSign,
    description: 'Packages or plans side by side.',
    fields: [
      HEADING, INTRO,
      {
        key: 'plans', label: 'Plans', kind: 'list', itemLabel: 'plan', titleKey: 'name', max: 4,
        newItem: () => ({ name: 'New plan', price: 'KSh 0', period: '', description: '', features: '', buttonLabel: 'Choose', buttonLink: '/contact', highlighted: false }),
        fields: [
          { key: 'name', label: 'Name', kind: 'text', max: 60 },
          { key: 'price', label: 'Price', kind: 'text', max: 30, placeholder: 'KSh 2,500' },
          { key: 'period', label: 'Per', kind: 'text', max: 30, placeholder: '/month' },
          { key: 'description', label: 'Description', kind: 'text', max: 160 },
          { key: 'features', label: 'What’s included (one per line)', kind: 'textarea', max: 1500, rows: 4 },
          { key: 'productId', label: 'Sell or book through the store (optional)', kind: 'products', multiple: false, hint: 'Link a product, service or stay: the button then adds it to the cart for checkout, or opens booking.' },
          { key: 'buttonLabel', label: 'Button', kind: 'text', max: 40 },
          { key: 'buttonLink', label: 'Button link', kind: 'link', showIf: (p) => !(Number(p.productId) > 0) },
          { key: 'highlighted', label: 'Highlight as “Most popular”', kind: 'toggle' },
        ],
      },
      BG,
    ],
    create: () => mk({
      type: 'pricing', heading: 'Simple pricing', text: '', background: 'none',
      plans: [
        { name: 'Basic', price: 'KSh 1,500', period: '/month', description: 'For getting started', features: 'First thing included\nSecond thing included', buttonLabel: 'Choose Basic', buttonLink: '/contact', highlighted: false },
        { name: 'Standard', price: 'KSh 3,500', period: '/month', description: 'Most people pick this', features: 'Everything in Basic\nAnother thing included\nPriority support', buttonLabel: 'Choose Standard', buttonLink: '/contact', highlighted: true },
        { name: 'Premium', price: 'KSh 7,000', period: '/month', description: 'For bigger needs', features: 'Everything in Standard\nDedicated manager', buttonLabel: 'Choose Premium', buttonLink: '/contact', highlighted: false },
      ],
    }),
    summary: (b) => `${str(b.heading) || 'Pricing'} · ${count(b.plans, 'plan')}`,
  },
  {
    type: 'contact', label: 'Contact', group: 'Conversion', icon: Mail,
    description: 'Your email, phone and address (from Settings → Store) and a message form.',
    fields: [
      HEADING, INTRO,
      { key: 'showDetails', label: 'Show email, phone and address', kind: 'toggle' },
      { key: 'showForm', label: 'Show the message form', kind: 'toggle' },
      BG,
    ],
    create: () => mk({ type: 'contact', heading: 'Get in touch', text: 'We usually reply within a working day.', showDetails: true, showForm: true, background: 'none' }),
    summary: (b) => [b.showDetails !== false && 'Details', b.showForm !== false && 'Form'].filter(Boolean).join(' + ') || 'Nothing shown',
  },
  // ---------------------------------------------------------------- Shop
  {
    type: 'banners', label: 'Promo banners', group: 'Shop', icon: Store,
    description: 'The rotating banners you manage in Marketing → Homepage.',
    fields: [],
    create: () => mk({ type: 'banners' }),
    summary: () => 'From Marketing → Homepage',
  },
  {
    type: 'shop', label: 'Shop section', group: 'Shop', icon: ShoppingBag,
    description: 'Categories, hot deals, featured, trending, best sellers or brands. Products are picked in Marketing → Homepage.',
    fields: [
      { key: 'section', label: 'Section', kind: 'select', options: SHOP_SECTIONS },
      { key: 'heading', label: 'Title (optional)', kind: 'text', max: 80, hint: 'Leave empty for the usual title.', showIf: (b) => b.section !== 'hot' },
    ],
    create: () => mk({ type: 'shop', section: 'featured', heading: '' }),
    summary: (b) => SHOP_SECTIONS.find(([k]) => k === b.section)?.[1] ?? 'Shop section',
  },
  {
    type: 'products', label: 'Listings grid', group: 'Shop', icon: Package,
    description: 'Real products, bookable services or stays (rooms, rentals) from your catalogue, to buy or book.',
    fields: [
      HEADING,
      { key: 'productIds', label: 'Pick exact items (optional)', kind: 'products', multiple: true, hint: 'Choose the products, services or stays to show, in your order. Leave empty to show items automatically with the filters below.' },
      { key: 'kind', label: 'Show', kind: 'select', options: [['', 'Everything'], ['physical', 'Products'], ['service', 'Bookable services (appointments)'], ['stay', 'Stays (rooms, rentals, nights)']], showIf: (b) => !picked(b) },
      { key: 'category', label: 'Category', kind: 'category', showIf: (b) => !picked(b) },
      { key: 'sort', label: 'Order', kind: 'select', options: [['popular', 'Best sellers'], ['latest', 'Newest'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low']], showIf: (b) => !picked(b) },
      { key: 'limit', label: 'How many', kind: 'number', min: 1, max: 48, showIf: (b) => !picked(b) },
      BG,
    ],
    create: () => mk({ type: 'products', heading: 'Shop our products', category: '', sort: 'popular', limit: 8, background: 'none' }),
    summary: (b) => picked(b) ? `${str(b.heading) || 'Listings'} · ${count(b.productIds, 'hand-picked item')}` : `${str(b.heading) || 'Listings'} · ${({ physical: 'products', service: 'services', stay: 'stays' } as Record<string, string>)[str(b.kind)] ?? 'everything'} · ${str(b.category) || 'all categories'}`,
  },
  {
    type: 'search', label: 'Search bar', group: 'Shop', icon: Search,
    description: 'A big search box with popular searches: for directories, rentals, listings and marketplaces.',
    fields: [
      HEADING, INTRO,
      { key: 'placeholder', label: 'Hint in the box', kind: 'text', max: 80 },
      { key: 'buttonLabel', label: 'Button', kind: 'text', max: 30 },
      {
        key: 'links', label: 'Popular searches', kind: 'list', itemLabel: 'search', titleKey: 'label', max: 10,
        newItem: () => ({ label: '', link: '' }),
        fields: [{ key: 'label', label: 'Label', kind: 'text', max: 40 }, { key: 'link', label: 'Link (optional)', kind: 'link', hint: 'Empty searches for the label.' }],
      },
      BG,
    ],
    create: () => mk({ type: 'search', heading: 'What are you looking for?', text: '', placeholder: 'Search…', buttonLabel: 'Search', background: 'tint', links: [] }),
    summary: (b) => str(b.heading) || 'Search bar',
  },
  // ---------------------------------------------------------------- Layout
  {
    type: 'spacer', label: 'Space / divider', group: 'Layout', icon: SeparatorHorizontal,
    description: 'Extra space between sections, with an optional line.',
    fields: [
      { key: 'size', label: 'Size', kind: 'segmented', options: [['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']] },
      { key: 'line', label: 'Show a line', kind: 'toggle' },
    ],
    create: () => mk({ type: 'spacer', size: 'md', line: true }),
    summary: (b) => `${{ sm: 'Small', md: 'Medium', lg: 'Large' }[str(b.size) as 'sm'] ?? 'Medium'} space${b.line ? ' with a line' : ''}`,
  },
];

export const BLOCK_GROUPS: BlockGroup[] = ['Headers', 'Content', 'Social proof', 'Conversion', 'Shop', 'Layout'];
export const blockDef = (type: string) => BLOCKS.find((d) => d.type === type);
export const createBlock = (type: BlockType) => blockDef(type)!.create();

/** A copy with new ids (for "Duplicate"). */
export const cloneBlock = (b: Block): Block => ({ ...JSON.parse(JSON.stringify(b)), id: newBlockId(b.type) });

// =============================================================================
// Templates
// =============================================================================

export interface Template {
  id: string;
  name: string;
  description: string;
  /** site = a whole home page · page = an inner page (About, Contact …) */
  kind: 'site' | 'page';
  /** Shown first for the home page / new pages. */
  emoji: string;
  blocks: () => Block[];
}

/** Builds a section of `type` with some fields changed. */
const b = (type: BlockType, patch: Obj = {}): Block => ({ ...createBlock(type), ...patch }) as Block;
const shop = (section: ShopSectionKey) => b('shop', { section });

export const TEMPLATES: Template[] = [
  // ---------------------------------------------------------------- Whole sites
  {
    id: 'store', kind: 'site', emoji: '🛍️', name: 'Online store',
    description: 'Promo banners, categories, hot deals and product shelves: a classic shop front.',
    blocks: () => [b('banners'), shop('categories'), shop('hot'), shop('featured'), shop('special'), shop('trending'), shop('popular'), shop('brands')],
  },
  {
    id: 'brand-store', kind: 'site', emoji: '✨', name: 'Brand store',
    description: 'A big brand headline, then categories and best sellers, with your story and reviews.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: 'New season', heading: 'Quality you can feel, prices you’ll love', text: 'Discover products picked by the {{storeName}} team, delivered to your door.', buttonLabel: 'Shop now', buttonLink: '/catalog', secondaryLabel: 'Our story', secondaryLink: '/about', background: 'tint' }),
      shop('categories'),
      b('products', { heading: 'Best sellers', sort: 'popular', limit: 8 }),
      b('features', { heading: '', columns: 4, style: 'plain', align: 'center', items: [
        { icon: '🚚', title: 'Fast delivery', text: 'Next-day in major towns.', link: '' },
        { icon: '🔒', title: 'Secure payment', text: 'M-Pesa and cards.', link: '' },
        { icon: '↩️', title: 'Easy returns', text: 'Within 7 days.', link: '/shipping-returns' },
        { icon: '💬', title: 'Real support', text: 'Talk to a person.', link: '/contact' },
      ] }),
      b('imageText', { eyebrow: 'Our story', heading: 'Why we started {{storeName}}', body: 'Share how the business began and what you care about. People buy from brands they trust.', buttonLabel: 'Read more', buttonLink: '/about' }),
      b('products', { heading: 'New arrivals', sort: 'latest', limit: 8 }),
      b('testimonials'),
      b('cta', { heading: 'Join thousands of happy customers', text: 'Create an account for faster checkout and order tracking.', buttonLabel: 'Create account', buttonLink: '/signup' }),
    ],
  },
  {
    id: 'business', kind: 'site', emoji: '🏢', name: 'Business / company',
    description: 'For a company website: services, why choose you, numbers, clients and a contact form.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: '{{storeName}}', heading: 'We help businesses grow with dependable solutions', text: 'Describe what your company does, who it serves and the result clients get.', buttonLabel: 'Talk to us', buttonLink: '/contact', secondaryLabel: 'Our services', secondaryLink: '#services' }),
      b('logos'),
      b('features', { anchor: 'services', heading: 'Our services', text: 'What we can do for you.', columns: 3, items: [
        { icon: '📊', title: 'Consulting', text: 'Describe this service in a sentence.', link: '' },
        { icon: '🛠️', title: 'Implementation', text: 'Describe this service in a sentence.', link: '' },
        { icon: '🤝', title: 'Support', text: 'Describe this service in a sentence.', link: '' },
      ] }),
      b('imageText', { eyebrow: 'About us', heading: 'A team you can rely on', body: 'Introduce the company: when it started, what it believes in and how it works with clients.', buttonLabel: 'More about us', buttonLink: '/about', background: 'light' }),
      b('stats', { background: 'none', items: [{ value: '250+', label: 'Clients served' }, { value: '15', label: 'Years of experience' }, { value: '98%', label: 'Would recommend us' }, { value: '3', label: 'Offices' }] }),
      b('testimonials', { heading: 'What clients say' }),
      b('cta', { heading: 'Let’s work together', text: 'Tell us about your project and we’ll reply within a day.', buttonLabel: 'Contact us', buttonLink: '/contact' }),
    ],
  },
  {
    id: 'services', kind: 'site', emoji: '🧰', name: 'Services & bookings',
    description: 'For salons, clinics, repairs, cleaning, tutors: services, prices, questions, book now.',
    blocks: () => [
      b('hero', { style: 'cover', eyebrow: 'Book in minutes', heading: 'Professional service, at a time that suits you', text: 'Say what you offer and where you work.', buttonLabel: 'Book now', buttonLink: '/contact', secondaryLabel: 'See prices', secondaryLink: '#pricing' }),
      b('features', { heading: 'Services', columns: 3, items: [
        { icon: '✂️', title: 'Service one', text: 'What it includes and how long it takes.', link: '' },
        { icon: '💆', title: 'Service two', text: 'What it includes and how long it takes.', link: '' },
        { icon: '🧴', title: 'Service three', text: 'What it includes and how long it takes.', link: '' },
      ] }),
      b('products', { heading: 'Book online', kind: 'service', sort: 'popular', limit: 8 }),
      b('pricing', { anchor: 'pricing' }),
      b('gallery', { heading: 'Our work' }),
      b('testimonials'),
      b('faq'),
      b('contact', { heading: 'Book or ask a question' }),
    ],
  },
  {
    id: 'restaurant', kind: 'site', emoji: '🍽️', name: 'Restaurant / café',
    description: 'A mouth-watering cover photo, your story, menu highlights, photos and how to find you.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', eyebrow: 'Welcome to {{storeName}}', heading: 'Fresh food, made with love', text: 'Open daily · Dine in, take away or delivery', buttonLabel: 'See the menu', buttonLink: '#menu', secondaryLabel: 'Order online', secondaryLink: '/catalog' }),
      b('imageText', { eyebrow: 'Our kitchen', heading: 'Cooked fresh every day', body: 'Tell guests about your food, your chef and where your ingredients come from.', imageSide: 'left' }),
      b('features', { anchor: 'menu', heading: 'Menu highlights', columns: 3, style: 'cards', align: 'center', items: [
        { icon: '🥘', title: 'Signature dish', text: 'What it is · KSh 950', link: '' },
        { icon: '🥗', title: 'Fresh salad', text: 'What it is · KSh 650', link: '' },
        { icon: '☕', title: 'House coffee', text: 'What it is · KSh 250', link: '' },
      ], background: 'light' }),
      b('products', { heading: 'Order online', kind: 'physical', sort: 'popular', limit: 8 }),
      b('gallery', { heading: 'From our kitchen', columns: 3 }),
      b('testimonials', { heading: 'Guests love us' }),
      b('features', { heading: 'Opening hours', columns: 2, style: 'plain', items: [
        { icon: '🕗', title: 'Monday – Friday', text: '7:00 AM – 10:00 PM', link: '' },
        { icon: '🕙', title: 'Saturday & Sunday', text: '9:00 AM – 11:00 PM', link: '' },
      ] }),
      b('contact', { heading: 'Find us', text: 'Reservations, events and catering enquiries.' }),
    ],
  },
  {
    id: 'portfolio', kind: 'site', emoji: '🎨', name: 'Personal / portfolio',
    description: 'For freelancers, creatives and professionals: who you are, your work and how to hire you.',
    blocks: () => [
      b('hero', { style: 'centered', eyebrow: 'Hi, I’m …', heading: 'I design and build things people love to use', text: 'A sentence about what you do and who you do it for.', buttonLabel: 'See my work', buttonLink: '#work', secondaryLabel: 'Hire me', secondaryLink: '/contact' }),
      b('gallery', { anchor: 'work', heading: 'Selected work', columns: 2 }),
      b('imageText', { eyebrow: 'About', heading: 'A little about me', body: 'Your background, what drives you and the kind of projects you take on.', imageSide: 'left', background: 'light' }),
      b('features', { heading: 'What I can help with', columns: 3, style: 'plain', items: [
        { icon: '🎯', title: 'Skill one', text: 'A sentence about it.', link: '' },
        { icon: '🧩', title: 'Skill two', text: 'A sentence about it.', link: '' },
        { icon: '📈', title: 'Skill three', text: 'A sentence about it.', link: '' },
      ] }),
      b('testimonials', { heading: 'Kind words' }),
      b('cta', { heading: 'Have a project in mind?', text: 'I’m taking on new work. Let’s talk.', buttonLabel: 'Get in touch', buttonLink: '/contact', background: 'dark' }),
    ],
  },
  {
    id: 'landing', kind: 'site', emoji: '🚀', name: 'Landing page',
    description: 'One product or launch: headline, benefits, video, pricing, questions and a sign-up button.',
    blocks: () => [
      b('hero', { style: 'centered', eyebrow: 'New', heading: 'The easiest way to get it done', text: 'One sentence on the problem you solve and for whom.', buttonLabel: 'Get started', buttonLink: '/signup', secondaryLabel: 'Watch the video', secondaryLink: '#video', background: 'tint' }),
      b('logos', { heading: 'As featured in' }),
      b('features', { heading: 'Why people switch', columns: 3 }),
      b('video', { anchor: 'video' }),
      b('stats', { background: 'dark' }),
      b('pricing'),
      b('faq'),
      b('cta'),
    ],
  },
  {
    id: 'nonprofit', kind: 'site', emoji: '💚', name: 'Non-profit / community',
    description: 'Your mission, impact in numbers, programmes, stories and a way to donate or volunteer.',
    blocks: () => [
      b('hero', { style: 'cover', heading: 'Together we can change lives', text: 'Your mission in one or two sentences.', buttonLabel: 'Donate', buttonLink: '/contact', secondaryLabel: 'Volunteer', secondaryLink: '/contact' }),
      b('stats', { heading: 'Our impact', items: [{ value: '12,000', label: 'People reached' }, { value: '35', label: 'Communities' }, { value: '400', label: 'Volunteers' }, { value: '9', label: 'Years' }] }),
      b('features', { heading: 'What we do', columns: 3, items: [
        { icon: '📚', title: 'Education', text: 'A sentence about this programme.', link: '' },
        { icon: '🩺', title: 'Health', text: 'A sentence about this programme.', link: '' },
        { icon: '🌱', title: 'Environment', text: 'A sentence about this programme.', link: '' },
      ] }),
      b('imageText', { eyebrow: 'Stories', heading: 'Meet Amina', body: 'Share one real story of someone your work has helped.' }),
      b('team', { heading: 'Our people' }),
      b('cta', { heading: 'Every shilling makes a difference', text: 'Support our work today.', buttonLabel: 'Donate now', buttonLink: '/contact' }),
    ],
  },
  {
    id: 'school', kind: 'site', emoji: '🎓', name: 'School / training',
    description: 'Programmes, how to enrol, results, facilities, fees and admissions questions.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: 'Admissions open', heading: 'Where every learner grows', text: 'One or two sentences about your school, college or training centre.', buttonLabel: 'Apply now', buttonLink: '/contact', secondaryLabel: 'Our programmes', secondaryLink: '#programmes' }),
      b('features', { anchor: 'programmes', heading: 'Programmes', columns: 3, items: [
        { icon: '📘', title: '[Programme one]', text: 'Who it’s for and how long it takes.', link: '' },
        { icon: '🧪', title: '[Programme two]', text: 'Who it’s for and how long it takes.', link: '' },
        { icon: '💻', title: '[Programme three]', text: 'Who it’s for and how long it takes.', link: '' },
      ] }),
      b('steps', { heading: 'How to enrol', background: 'light' }),
      b('stats', { items: [{ value: '[Number]', label: 'Students' }, { value: '[Number]', label: 'Qualified teachers' }, { value: '[Number]%', label: 'Pass rate' }, { value: '[Year]', label: 'Founded' }] }),
      b('gallery', { heading: 'Our campus' }),
      b('pricing', { heading: 'Fees' }),
      b('faq', { heading: 'Admissions questions' }),
      b('map', { heading: 'Visit us' }),
    ],
  },
  {
    id: 'hotel', kind: 'site', emoji: '🏨', name: 'Hotel / lodge / Airbnb',
    description: 'A beautiful cover photo, rooms and rates, amenities, guest reviews and how to book.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', eyebrow: 'Welcome', heading: 'Your peaceful stay starts here', text: 'Where you are and what makes staying with you special.', buttonLabel: 'Book a room', buttonLink: '/contact', secondaryLabel: 'See rooms', secondaryLink: '#rooms' }),
      b('features', { heading: 'Amenities', columns: 4, style: 'plain', align: 'center', items: [
        { icon: '📶', title: 'Free Wi-Fi', text: '', link: '' }, { icon: '🍳', title: 'Breakfast', text: '', link: '' },
        { icon: '🅿️', title: 'Parking', text: '', link: '' }, { icon: '🏊', title: 'Pool', text: '', link: '' },
      ] }),
      b('products', { heading: 'Book a room', kind: 'stay', sort: 'popular', limit: 8 }),
      b('pricing', { anchor: 'rooms', heading: 'Rooms & rates', plans: [
        { name: 'Standard room', price: '[Price]', period: '/night', description: 'Sleeps 2', features: 'Queen bed\nEn-suite bathroom', buttonLabel: 'Book', buttonLink: '/contact', highlighted: false },
        { name: 'Deluxe room', price: '[Price]', period: '/night', description: 'Sleeps 2', features: 'King bed\nBalcony\nBreakfast included', buttonLabel: 'Book', buttonLink: '/contact', highlighted: true },
        { name: 'Family suite', price: '[Price]', period: '/night', description: 'Sleeps 4', features: 'Two bedrooms\nLounge', buttonLabel: 'Book', buttonLink: '/contact', highlighted: false },
      ] }),
      b('gallery', { heading: 'Take a look around', columns: 3 }),
      b('testimonials', { heading: 'What guests say' }),
      b('map', { heading: 'Getting here' }),
      b('cta', { heading: 'Ready for a break?', text: 'Book directly for the best rate.', buttonLabel: 'Book now', buttonLink: '/contact' }),
    ],
  },
  {
    id: 'clinic', kind: 'site', emoji: '🩺', name: 'Clinic / health',
    description: 'Services, your doctors, how appointments work, insurance questions and directions.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: 'Caring for you', heading: 'Quality healthcare close to home', text: 'Who you serve and the care you offer.', buttonLabel: 'Book an appointment', buttonLink: '/contact', secondaryLabel: 'Call us', secondaryLink: '/contact', background: 'tint' }),
      b('features', { heading: 'Our services', columns: 3, items: [
        { icon: '🩺', title: 'General consultation', text: 'A sentence about this service.', link: '' },
        { icon: '🧪', title: 'Laboratory', text: 'A sentence about this service.', link: '' },
        { icon: '🤰', title: 'Maternal care', text: 'A sentence about this service.', link: '' },
      ] }),
      b('steps', { heading: 'Booking an appointment' }),
      b('products', { heading: 'Book an appointment', kind: 'service', sort: 'popular', limit: 8 }),
      b('team', { heading: 'Our doctors' }),
      b('faq', { heading: 'Insurance and payment' }),
      b('map', { heading: 'Find the clinic' }),
    ],
  },
  {
    id: 'events', kind: 'site', emoji: '🎤', name: 'Event / conference',
    description: 'Date and venue, the programme, speakers, tickets and venue map.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', eyebrow: '[Date] · [Venue]', heading: 'The event name', text: 'What the event is about and who should come.', buttonLabel: 'Get tickets', buttonLink: '#tickets', secondaryLabel: 'See the programme', secondaryLink: '#programme' }),
      b('steps', { anchor: 'programme', heading: 'Programme', items: [{ title: '[Time] · Opening', text: 'What happens.' }, { title: '[Time] · Keynote', text: 'What happens.' }, { title: '[Time] · Workshops', text: 'What happens.' }, { title: '[Time] · Networking', text: 'What happens.' }] }),
      b('team', { heading: 'Speakers' }),
      b('pricing', { anchor: 'tickets', heading: 'Tickets', plans: [
        { name: 'Regular', price: '[Price]', period: '', description: 'Full day access', features: 'All talks\nLunch', buttonLabel: 'Buy', buttonLink: '/contact', highlighted: false },
        { name: 'VIP', price: '[Price]', period: '', description: 'The best seats', features: 'All talks\nLunch\nSpeaker dinner', buttonLabel: 'Buy', buttonLink: '/contact', highlighted: true },
      ] }),
      b('logos', { heading: 'Sponsors' }),
      b('faq'),
      b('map', { heading: 'Venue' }),
    ],
  },
  {
    id: 'realestate', kind: 'site', emoji: '🏡', name: 'Real estate / property',
    description: 'Featured listings as a gallery, services for buyers and sellers, process and contact.',
    blocks: () => [
      b('hero', { style: 'cover', heading: 'Find a home you’ll love', text: 'Where you work and the kind of property you deal in.', buttonLabel: 'View properties', buttonLink: '#listings', secondaryLabel: 'Sell with us', secondaryLink: '/contact' }),
      b('gallery', { anchor: 'listings', heading: 'Featured properties', columns: 3, items: [
        { image: '', caption: '[3-bedroom house] · [Location] · [Price]', link: '/contact' },
        { image: '', caption: '[2-bedroom apartment] · [Location] · [Price]', link: '/contact' },
        { image: '', caption: '[Plot] · [Location] · [Price]', link: '/contact' },
      ] }),
      b('features', { heading: 'How we help', columns: 3, items: [
        { icon: '🔑', title: 'Buying', text: 'A sentence about this.', link: '' },
        { icon: '🏷️', title: 'Selling', text: 'A sentence about this.', link: '' },
        { icon: '🏢', title: 'Letting & management', text: 'A sentence about this.', link: '' },
      ], background: 'light' }),
      b('steps', { heading: 'How it works' }),
      b('testimonials'),
      b('contact', { heading: 'Talk to an agent' }),
    ],
  },
  {
    id: 'fitness', kind: 'site', emoji: '💪', name: 'Gym / fitness / sports',
    description: 'Classes, membership plans, trainers, opening hours and a free-trial call to action.',
    blocks: () => [
      b('hero', { style: 'cover', heading: 'Stronger every week', text: 'What your gym, studio or club offers.', buttonLabel: 'Start a free trial', buttonLink: '/contact', secondaryLabel: 'Membership', secondaryLink: '#membership' }),
      b('features', { heading: 'Classes', columns: 4, items: [
        { icon: '🏋️', title: 'Strength', text: '', link: '' }, { icon: '🧘', title: 'Yoga', text: '', link: '' },
        { icon: '🚴', title: 'Spin', text: '', link: '' }, { icon: '🥊', title: 'Boxing', text: '', link: '' },
      ] }),
      b('pricing', { anchor: 'membership', heading: 'Membership' }),
      b('team', { heading: 'Trainers' }),
      b('columns', { heading: 'Opening hours', columns: [{ heading: 'Weekdays', body: '[5:00 AM – 10:00 PM]' }, { heading: 'Weekends', body: '[7:00 AM – 6:00 PM]' }] }),
      b('testimonials'),
      b('cta', { heading: 'Your first week is on us', buttonLabel: 'Claim free trial', buttonLink: '/contact', text: '' }),
    ],
  },
  {
    id: 'faith', kind: 'site', emoji: '⛪', name: 'Church / faith community',
    description: 'Service times, about, ministries, leadership and where to find you.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', heading: 'Welcome home', text: 'A sentence welcoming visitors.', buttonLabel: 'Plan your visit', buttonLink: '#visit', secondaryLabel: 'Give', secondaryLink: '/contact' }),
      b('columns', { anchor: 'visit', heading: 'Service times', columns: [{ heading: 'Sunday', body: '[8:00 AM] · [10:30 AM]' }, { heading: 'Midweek', body: '[Wednesday 6:00 PM]' }] }),
      b('imageText', { eyebrow: 'Who we are', heading: 'A community of faith', body: 'Share your story and beliefs.' }),
      b('features', { heading: 'Ministries', columns: 3, items: [
        { icon: '🧒', title: 'Children', text: '', link: '' }, { icon: '🎶', title: 'Worship', text: '', link: '' }, { icon: '🤲', title: 'Outreach', text: '', link: '' },
      ] }),
      b('team', { heading: 'Leadership' }),
      b('map', { heading: 'Find us' }),
    ],
  },
  {
    id: 'agency', kind: 'site', emoji: '💼', name: 'Agency / consultancy / law firm',
    description: 'Expertise, how you work, case studies, team and an enquiry form.',
    blocks: () => [
      b('hero', { style: 'centered', eyebrow: '{{storeName}}', heading: 'Expert advice that moves you forward', text: 'Who you help and the outcome you deliver.', buttonLabel: 'Book a consultation', buttonLink: '/contact', secondaryLabel: 'Our expertise', secondaryLink: '#expertise' }),
      b('logos', { heading: 'Clients we’ve worked with' }),
      b('features', { anchor: 'expertise', heading: 'Expertise', columns: 2, style: 'cards', items: [
        { icon: '⚖️', title: 'Practice area one', text: 'A sentence about it.', link: '' },
        { icon: '📑', title: 'Practice area two', text: 'A sentence about it.', link: '' },
        { icon: '🏛️', title: 'Practice area three', text: 'A sentence about it.', link: '' },
        { icon: '🤝', title: 'Practice area four', text: 'A sentence about it.', link: '' },
      ] }),
      b('steps', { heading: 'How we work', background: 'light' }),
      b('gallery', { heading: 'Case studies', columns: 3 }),
      b('team', { heading: 'Our people' }),
      b('contact', { heading: 'Tell us about your matter' }),
    ],
  },
  {
    id: 'stays', kind: 'site', emoji: '🛏️', name: 'Short stays / Airbnb',
    description: 'Search your rooms and homes, bookable stays from your catalogue, amenities, how booking works and the area.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', eyebrow: '[Location]', heading: 'Stay somewhere you’ll love', text: 'Cosy, clean homes and rooms, ready when you are.', buttonLabel: 'See available stays', buttonLink: '#stays', secondaryLabel: '', secondaryLink: '' }),
      b('search', { heading: 'Find your stay', placeholder: 'Search by area, e.g. Westlands', buttonLabel: 'Search', links: [{ label: '1 bedroom', link: '' }, { label: 'Family', link: '' }, { label: 'With pool', link: '' }] }),
      b('products', { anchor: 'stays', heading: 'Available stays', kind: 'stay', sort: 'popular', limit: 8 }),
      b('features', { heading: 'Every stay includes', columns: 4, style: 'plain', align: 'center', items: [
        { icon: '📶', title: 'Fast Wi-Fi', text: '', link: '' }, { icon: '🧺', title: 'Fresh linen', text: '', link: '' },
        { icon: '🔐', title: 'Self check-in', text: '', link: '' }, { icon: '🧼', title: 'Professional cleaning', text: '', link: '' },
      ] }),
      b('steps', { heading: 'How booking works', items: [{ title: 'Pick your dates', text: 'Choose a stay and check availability.' }, { title: 'Pay securely', text: 'M-Pesa or card.' }, { title: 'Get your check-in details', text: 'Sent to your phone before arrival.' }] }),
      b('testimonials', { heading: 'Guest reviews' }),
      b('faq', { heading: 'Good to know', items: [{ question: 'What time is check-in?', answer: '[Check-in time]. Check-out is [check-out time].' }, { question: 'Can I cancel?', answer: '[Your cancellation policy].' }] }),
      b('map', { heading: 'Where we are' }),
    ],
  },
  {
    id: 'property', kind: 'site', emoji: '🏘️', name: 'Property / house management',
    description: 'For landlords and managers: services, rentals to let, fees, how it works and an enquiry form.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: 'Property management', heading: 'Your property, managed properly', text: 'We find tenants, collect rent and look after maintenance, so you don’t have to.', buttonLabel: 'Get a free valuation', buttonLink: '/contact', secondaryLabel: 'Homes to let', secondaryLink: '#rentals' }),
      b('features', { heading: 'What we handle', columns: 3, items: [
        { icon: '🧾', title: 'Rent collection', text: 'On time, every month, with clear statements.', link: '' },
        { icon: '🔎', title: 'Tenant screening', text: 'References and checks before anyone moves in.', link: '' },
        { icon: '🛠️', title: 'Maintenance', text: 'Repairs arranged with trusted local trades.', link: '' },
        { icon: '📋', title: 'Inspections', text: 'Regular visits with photo reports.', link: '' },
        { icon: '⚖️', title: 'Leases & compliance', text: 'Agreements and notices done right.', link: '' },
        { icon: '📱', title: 'Owner updates', text: 'Know what’s happening, any time.', link: '' },
      ] }),
      b('products', { anchor: 'rentals', heading: 'Homes to let', kind: 'stay', sort: 'latest', limit: 8 }),
      b('steps', { heading: 'How it works', background: 'light' }),
      b('pricing', { heading: 'Management fees', plans: [
        { name: 'Letting only', price: '[%]', period: 'of first month', description: 'We find the tenant', features: 'Marketing\nViewings\nTenant checks', buttonLabel: 'Enquire', buttonLink: '/contact', highlighted: false },
        { name: 'Full management', price: '[%]', period: 'of rent', description: 'Hands-off for owners', features: 'Everything in Letting\nRent collection\nMaintenance\nInspections', buttonLabel: 'Enquire', buttonLink: '/contact', highlighted: true },
      ] }),
      b('testimonials', { heading: 'Owners and tenants say' }),
      b('contact', { heading: 'Talk to us about your property' }),
    ],
  },
  {
    id: 'car-rental', kind: 'site', emoji: '🚗', name: 'Car hire / rides / transport',
    description: 'Your fleet to book, how it works, prices per day or trip, requirements and a booking call to action.',
    blocks: () => [
      b('hero', { style: 'cover', heading: 'Reliable cars, whenever you need one', text: 'Self-drive or with a driver. Airport pick-ups, weddings, safaris and daily hire.', buttonLabel: 'See the fleet', buttonLink: '#fleet', secondaryLabel: 'Book a ride', secondaryLink: '/contact' }),
      b('search', { heading: 'Find a car', placeholder: 'e.g. SUV, 7 seater, automatic', links: [{ label: 'SUV', link: '' }, { label: 'Saloon', link: '' }, { label: 'Van', link: '' }] }),
      b('products', { anchor: 'fleet', heading: 'Our fleet', kind: '', sort: 'popular', limit: 8 }),
      b('features', { heading: 'Ways to ride', columns: 3, items: [
        { icon: '🔑', title: 'Self-drive hire', text: 'By the day or week.', link: '' },
        { icon: '🧑‍✈️', title: 'With a driver', text: 'Sit back; we’ll do the driving.', link: '' },
        { icon: '✈️', title: 'Airport transfers', text: 'Met at arrivals, on time.', link: '' },
      ], background: 'light' }),
      b('steps', { heading: 'How to book', items: [{ title: 'Choose a car', text: 'Pick a vehicle and your dates.' }, { title: 'Confirm and pay', text: 'Pay a deposit by M-Pesa or card.' }, { title: 'Pick up or get picked up', text: 'Collect it, or we deliver it to you.' }] }),
      b('columns', { heading: 'What you need', columns: [{ heading: 'Self-drive', body: '- Valid driving licence ([years] years+)\n- National ID or passport\n- Refundable deposit' }, { heading: 'Chauffeur', body: '- Pick-up location and time\n- Number of passengers' }] }),
      b('faq'),
      b('cta', { heading: 'Need a car today?', text: 'Call or message us and we’ll sort it.', buttonLabel: 'Book now', buttonLink: '/contact' }),
    ],
  },
  {
    id: 'food-delivery', kind: 'site', emoji: '🍔', name: 'Food ordering & delivery',
    description: 'Order food online: menu categories, today’s dishes to add to cart, delivery areas and how it works.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: 'Hot and fresh', heading: 'Delicious food, delivered fast', text: 'Order online and track it to your door.', buttonLabel: 'Order now', buttonLink: '#menu', secondaryLabel: 'Delivery areas', secondaryLink: '#delivery', background: 'tint' }),
      b('shop', { section: 'categories', heading: 'Menu' }),
      b('products', { anchor: 'menu', heading: 'Today’s favourites', kind: 'physical', sort: 'popular', limit: 8 }),
      b('steps', { heading: 'How ordering works', items: [{ title: 'Choose your food', text: 'Add dishes to your cart.' }, { title: 'Pay', text: 'M-Pesa, card or cash on delivery.' }, { title: 'Enjoy', text: 'Delivered in about [minutes] minutes.' }] }),
      b('columns', { anchor: 'delivery', heading: 'Delivery', columns: [{ heading: 'Areas', body: '[Area one], [Area two], [Area three]' }, { heading: 'Hours', body: '[10:00 AM – 10:00 PM] daily' }, { heading: 'Fees', body: 'Free over [amount]; otherwise [fee]' }] }),
      b('testimonials', { heading: 'Happy customers' }),
      b('cta', { heading: 'Hungry?', text: 'Your next meal is a few taps away.', buttonLabel: 'Order now', buttonLink: '#menu' }),
    ],
  },
  {
    id: 'salon', kind: 'site', emoji: '💇', name: 'Salon / barber / spa',
    description: 'Treatments to book online, prices, stylists, photos of your work and how to find you.',
    blocks: () => [
      b('hero', { style: 'cover', align: 'center', eyebrow: 'Book online in a minute', heading: 'Look good. Feel great.', text: 'Hair, nails, beauty and relaxation by people who care.', buttonLabel: 'Book an appointment', buttonLink: '#book', secondaryLabel: 'Prices', secondaryLink: '#prices' }),
      b('products', { anchor: 'book', heading: 'Book a treatment', kind: 'service', sort: 'popular', limit: 8 }),
      b('pricing', { anchor: 'prices', heading: 'Price list', plans: [
        { name: 'Hair', price: 'from [price]', period: '', description: '', features: 'Cut & blow-dry\nBraids\nColour', buttonLabel: 'Book', buttonLink: '#book', highlighted: false },
        { name: 'Nails', price: 'from [price]', period: '', description: '', features: 'Manicure\nPedicure\nGel', buttonLabel: 'Book', buttonLink: '#book', highlighted: true },
        { name: 'Spa', price: 'from [price]', period: '', description: '', features: 'Massage\nFacial\nWaxing', buttonLabel: 'Book', buttonLink: '#book', highlighted: false },
      ] }),
      b('team', { heading: 'Our stylists' }),
      b('gallery', { heading: 'Our work', columns: 4, items: Array.from({ length: 8 }, () => ({ image: '', caption: '', link: '' })) }),
      b('testimonials'),
      b('columns', { heading: 'Opening hours', columns: [{ heading: 'Mon – Fri', body: '[8:00 AM – 8:00 PM]' }, { heading: 'Sat – Sun', body: '[9:00 AM – 6:00 PM]' }] }),
      b('map', { heading: 'Visit us' }),
    ],
  },
  {
    id: 'hospital', kind: 'site', emoji: '🏥', name: 'Hospital / medical centre',
    description: 'Departments, appointments to book, emergency info, doctors, visiting hours, insurance and directions.',
    blocks: () => [
      b('hero', { style: 'split', eyebrow: '24-hour emergency: [phone]', heading: 'Expert care for every stage of life', text: 'Who you are and the communities you serve.', buttonLabel: 'Book an appointment', buttonLink: '#appointments', secondaryLabel: 'Find a department', secondaryLink: '#departments', background: 'tint' }),
      b('search', { heading: 'Find a doctor or service', placeholder: 'e.g. paediatrics, X-ray, dentist' }),
      b('features', { anchor: 'departments', heading: 'Departments', columns: 4, items: [
        { icon: '🚑', title: 'Emergency', text: 'Open 24/7.', link: '' }, { icon: '👶', title: 'Maternity', text: '', link: '' },
        { icon: '🦴', title: 'Orthopaedics', text: '', link: '' }, { icon: '🫀', title: 'Cardiology', text: '', link: '' },
        { icon: '🧒', title: 'Paediatrics', text: '', link: '' }, { icon: '🦷', title: 'Dental', text: '', link: '' },
        { icon: '🔬', title: 'Laboratory', text: '', link: '' }, { icon: '🩻', title: 'Imaging', text: '', link: '' },
      ] }),
      b('products', { anchor: 'appointments', heading: 'Book an appointment', kind: 'service', sort: 'popular', limit: 8 }),
      b('stats', { items: [{ value: '[Number]', label: 'Beds' }, { value: '[Number]', label: 'Specialists' }, { value: '24/7', label: 'Emergency care' }, { value: '[Year]', label: 'Serving since' }] }),
      b('team', { heading: 'Our specialists' }),
      b('columns', { heading: 'Visiting & emergencies', columns: [{ heading: 'Visiting hours', body: '[12:30 – 2:00 PM] and [5:00 – 7:00 PM]' }, { heading: 'Emergency', body: 'Call **[phone]** or come straight to the emergency entrance.' }, { heading: 'Insurance', body: 'We accept [insurers].' }] }),
      b('faq'),
      b('map', { heading: 'Getting here' }),
    ],
  },
  {
    id: 'directory', kind: 'site', emoji: '🔎', name: 'Directory / search / marketplace',
    description: 'A search-first home page: big search bar, categories, latest listings, how it works and “list your business”.',
    blocks: () => [
      b('search', { heading: 'Find exactly what you need', text: 'Search thousands of listings near you.', placeholder: 'What are you looking for?', background: 'brand', links: [{ label: 'Popular search one', link: '' }, { label: 'Popular search two', link: '' }, { label: 'Popular search three', link: '' }] }),
      b('shop', { section: 'categories', heading: 'Browse by category' }),
      b('products', { heading: 'Latest listings', kind: '', sort: 'latest', limit: 12 }),
      b('steps', { heading: 'How it works', items: [{ title: 'Search', text: 'Find what you need by name, category or area.' }, { title: 'Compare', text: 'Check prices, photos and reviews.' }, { title: 'Book or buy', text: 'Pay securely online.' }] }),
      b('stats'),
      b('cta', { heading: 'Have something to offer?', text: 'List your business, services or rentals and reach new customers.', buttonLabel: 'Become a seller', buttonLink: '/contact' }),
    ],
  },
  {
    id: 'bookings', kind: 'site', emoji: '📅', name: 'Appointments & bookings (any business)',
    description: 'For anything people book: services from your catalogue to book online, how it works, prices, team and FAQs.',
    blocks: () => [
      b('hero', { style: 'centered', eyebrow: 'Book online 24/7', heading: 'Book in under a minute', text: 'Choose a service, pick a time, done.', buttonLabel: 'Book now', buttonLink: '#book', secondaryLabel: '', secondaryLink: '', background: 'tint' }),
      b('products', { anchor: 'book', heading: 'Choose a service', kind: 'service', sort: 'popular', limit: 12 }),
      b('steps', { heading: 'How it works', items: [{ title: 'Choose a service', text: '' }, { title: 'Pick a date and time', text: '' }, { title: 'Pay or confirm', text: '' }, { title: 'Get a reminder', text: '' }] }),
      b('team', { heading: 'Who you’ll see' }),
      b('testimonials'),
      b('faq', { heading: 'Booking questions', items: [{ question: 'Can I reschedule?', answer: '[Your rescheduling policy].' }, { question: 'How do I pay?', answer: '[Payment options].' }] }),
      b('map'),
    ],
  },
  { id: 'blank', kind: 'site', emoji: '⬜', name: 'Blank', description: 'Start from nothing and add sections yourself.', blocks: () => [] },
  // ---------------------------------------------------------------- Inner pages
  {
    id: 'about', kind: 'page', emoji: '👋', name: 'About us',
    description: 'Your story, mission, numbers, team and a call to action.',
    blocks: () => [
      b('hero', { style: 'banner', eyebrow: 'About us', heading: 'Shopping made fast, fair and trustworthy', text: '' }),
      b('imageText', { eyebrow: 'Our story', heading: 'How {{storeName}} began', body: 'Tell the story of the business in a few short paragraphs.' }),
      b('features', { heading: 'What we stand for', columns: 3, style: 'plain', items: [
        { icon: '✅', title: 'Honesty', text: 'A sentence about this value.', link: '' },
        { icon: '⚡', title: 'Speed', text: 'A sentence about this value.', link: '' },
        { icon: '❤️', title: 'Care', text: 'A sentence about this value.', link: '' },
      ] }),
      b('stats'),
      b('team'),
      b('cta', { heading: 'Questions? We’d love to hear from you', buttonLabel: 'Contact us', buttonLink: '/contact', text: '' }),
    ],
  },
  {
    id: 'contact', kind: 'page', emoji: '✉️', name: 'Contact',
    description: 'Page title, your contact details and a message form.',
    blocks: () => [b('hero', { style: 'simple', heading: 'Contact us', text: 'We’re here to help. Reach us any way you like.' }), b('contact', { heading: '', text: '' }), b('faq', { heading: 'Before you write', source: 'help', group: '' })],
  },
  {
    id: 'policy', kind: 'page', emoji: '📜', name: 'Policy / legal',
    description: 'Terms, privacy or refund policy, with an “On this page” menu and the last-updated date.',
    blocks: () => [b('hero', { style: 'simple', heading: 'Policy title', text: '' }), b('text', { toc: true, showUpdated: true, body: 'A short introduction to the policy.\n\n## First section\n\nText of the first section.\n\n## Second section\n\nText of the second section.' })],
  },
  {
    id: 'simple', kind: 'page', emoji: '📝', name: 'Simple text page',
    description: 'A title and text, for anything else.',
    blocks: () => [b('hero', { style: 'simple', heading: 'Page title', text: '' }), b('text')],
  },
  {
    id: 'services-page', kind: 'page', emoji: '🧾', name: 'Services & prices',
    description: 'What you offer, your real services to book or buy online, packages, questions and a contact button.',
    blocks: () => [b('hero', { style: 'banner', eyebrow: 'Services', heading: 'How we can help', text: '' }), b('features', { heading: '' }), b('products', { heading: 'Book or buy online', kind: 'service', sort: 'popular', limit: 8 }), b('pricing'), b('faq'), b('cta')],
  },
  {
    id: 'faq-page', kind: 'page', emoji: '❓', name: 'Help / FAQ',
    description: 'Questions from the FAQs tab, then a contact button.',
    blocks: () => [b('hero', { style: 'centered', heading: 'How can we help?', text: '', buttonLabel: '', secondaryLabel: '' }), b('faq', { heading: '', source: 'help', group: '' }), b('cta', { heading: 'Still have questions?', text: 'Our team is available Mon–Sat, 8 AM – 8 PM.', buttonLabel: 'Get in touch', buttonLink: '/contact', background: 'tint' })],
  },
  {
    id: 'process', kind: 'page', emoji: '🔢', name: 'How it works',
    description: 'Your process step by step, questions, and a call to action.',
    blocks: () => [b('hero', { style: 'banner', eyebrow: 'How it works', heading: 'Simple from start to finish', text: '' }), b('steps'), b('faq'), b('cta')],
  },
  {
    id: 'location', kind: 'page', emoji: '📍', name: 'Locations / find us',
    description: 'Opening hours, a map and your contact details.',
    blocks: () => [b('hero', { style: 'simple', heading: 'Find us', text: '' }), b('columns', { heading: 'Opening hours', columns: [{ heading: 'Monday – Friday', body: '[8:00 AM – 6:00 PM]' }, { heading: 'Saturday', body: '[9:00 AM – 4:00 PM]' }] }), b('map', { heading: '' }), b('contact', { heading: 'Get in touch', text: '' })],
  },
  {
    id: 'gallery-page', kind: 'page', emoji: '🖼️', name: 'Gallery / portfolio',
    description: 'A big photo grid with a short intro.',
    blocks: () => [b('hero', { style: 'simple', heading: 'Gallery', text: 'A look at our work.' }), b('gallery', { heading: '', columns: 3, items: Array.from({ length: 6 }, () => ({ image: '', caption: '', link: '' })) }), b('cta')],
  },
  {
    id: 'careers', kind: 'page', emoji: '💼', name: 'Careers',
    description: 'Why work with you, perks, open roles and how to apply.',
    blocks: () => [
      b('hero', { style: 'banner', eyebrow: 'Careers', heading: 'Build the future of shopping with us', text: '' }),
      b('features', { heading: 'Why work here', columns: 4, style: 'plain', items: [
        { icon: '🏥', title: 'Medical cover', text: '', link: '' }, { icon: '📈', title: 'Growth', text: '', link: '' },
        { icon: '🏡', title: 'Flexible work', text: '', link: '' }, { icon: '🎉', title: 'Great team', text: '', link: '' },
      ] }),
      b('text', { heading: 'Open roles', body: '- **Role title** — Location · Full time\n- **Role title** — Location · Part time\n\nSend your CV to [{{supportEmail}}](mailto:{{supportEmail}}).' }),
      b('cta', { heading: 'Don’t see your role?', text: 'Send us your CV anyway.', buttonLabel: 'Get in touch', buttonLink: '/contact' }),
    ],
  },
];
