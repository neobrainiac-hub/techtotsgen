import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ResourceCategory,
  ResourceFormat,
  ResourceItem,
} from '../types/domain';
import { sanitizeMediaUrl } from './socialService';

export const RESOURCE_CATEGORIES: Array<{
  id: 'all' | ResourceCategory | 'saved';
  label: string;
}> = [
  { id: 'all', label: 'All resources' },
  { id: 'stem', label: 'STEM Guides' },
  { id: 'kits', label: 'Starter Kits' },
  { id: 'faith', label: 'Faith & Ethics' },
  { id: 'educator', label: 'Educator Packs' },
  { id: 'saved', label: 'Saved' },
];

export const createResourceSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Resource title must be at least 4 characters.')
    .max(140, 'Resource title must be 140 characters or fewer.'),
  summary: z
    .string()
    .trim()
    .min(10, 'Include a concise summary of what learners will gain.')
    .max(600, 'Summary must be 600 characters or fewer.'),
  category: z.enum(['stem', 'kits', 'faith', 'educator']).default('stem'),
  format: z.enum(['pdf', 'guide', 'kit', 'deck']).default('guide'),
  formatDetail: z.string().trim().max(40).optional().default('Guide'),
  ageGroup: z.string().trim().min(2).max(40).default('Ages 10–18'),
  contentMarkdown: z
    .string()
    .trim()
    .min(20, 'Please include a short guide outline or checklist for readers.')
    .max(5000, 'Guide content must be 5,000 characters or fewer.'),
});

function categoryLabelOf(cat: string): string {
  switch (cat) {
    case 'stem':
      return 'STEM Guides';
    case 'kits':
      return 'Starter Kits';
    case 'faith':
      return 'Faith & Ethics';
    case 'educator':
      return 'Educator Packs';
    default:
      return 'STEM Guides';
  }
}

export const PREVIEW_RESOURCES: ResourceItem[] = [
  {
    id: 'preview-res-micropython-handbook',
    authorId: 'preview-david',
    authorName: 'David Kim',
    title: 'MicroPython Robotics Handbook',
    summary:
      'Step-by-step wiring diagrams, PWM motor control loops, and sensor calibration worksheets.',
    category: 'stem',
    categoryLabel: 'STEM Guides',
    format: 'pdf',
    formatDetail: 'PDF Guide · 4.2 MB',
    fileUrl: null,
    ageGroup: 'Ages 12–18',
    viewerHasSaved: true,
    createdAt: new Date(Date.now() - 3 * 86400 * 1000).toISOString(),
    contentMarkdown: `1. Power Rail & Servo Safety Check
Verify 5V regulated supply before connecting SG90 or MG996R servos. Keep microcontroller logic ground tied cleanly to motor battery ground.

2. Clean PWM Calibration Loop
Clamp pulse duty cycles between safe mechanical end-stops (typically 500–2400 microseconds) so joints never stall against hard chassis limits.

3. Telemetry Verification Worksheet
Log ultrasonic distance samples every 100 ms and compute a 5-point moving average before triggering autonomous obstacle turns.`,
  },
  {
    id: 'preview-res-showcase-pitch-deck',
    authorId: 'preview-amara',
    authorName: 'Amara Okafor',
    title: 'Spring Showcase Pitch Deck',
    summary:
      'Clean slide structure and milestone checklist for student teams presenting hardware demos.',
    category: 'kits',
    categoryLabel: 'Starter Kits',
    format: 'deck',
    formatDetail: 'Template · 12 slides',
    fileUrl: null,
    ageGroup: 'All Builders',
    viewerHasSaved: false,
    createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    contentMarkdown: `Slide 1–2: The Real-World Problem
State who your project helps in two plain-English sentences and show one sketch or prototype photo.

Slide 3–5: System Architecture & Safety
Walk mentors through power, sensors, software state flow, and what happens if a sensor disconnects.

Slide 6–8: Live Demo Script & Next Milestone
Prepare a 90-second live demo with one backup clip and list what your team wants feedback on.`,
  },
  {
    id: 'preview-res-digital-stewardship',
    authorId: 'preview-jordan',
    authorName: 'Jordan Cole',
    title: 'Digital Stewardship for Builders',
    summary:
      'Discussion questions pairing Proverbs & John 15 with ethical AI and humane product design.',
    category: 'faith',
    categoryLabel: 'Faith & Ethics',
    format: 'guide',
    formatDetail: 'Curriculum · 6 units',
    fileUrl: null,
    ageGroup: 'Youth & Mentors',
    viewerHasSaved: true,
    createdAt: new Date(Date.now() - 8 * 86400 * 1000).toISOString(),
    contentMarkdown: `Unit 1: Wisdom Before Speed (Proverbs 3:5–6)
Why does good engineering start with humility, listening to users, and respecting guardrails?

Unit 2: Bearing Fruit Together (John 15:5–12)
Compare extractive engagement tricks with calm tools that help families and classmates flourish.

Unit 3: Accessibility as Hospitality
Audit one screen with keyboard navigation and light/dark contrast checks so every learner feels welcomed.`,
  },
  {
    id: 'preview-res-family-stem-kit',
    authorId: 'preview-david',
    authorName: 'TechTotsGen Team',
    title: 'Family STEM Night Facilitator Kit',
    summary:
      'Printable station cards, supply lists, and 45-minute challenge prompts for community hosts.',
    category: 'educator',
    categoryLabel: 'Educator Packs',
    format: 'kit',
    formatDetail: 'Workbook · 1.8 MB',
    fileUrl: null,
    ageGroup: 'Families & Educators',
    viewerHasSaved: false,
    createdAt: new Date(Date.now() - 10 * 86400 * 1000).toISOString(),
    contentMarkdown: `Station A (15 min): Paper Bridge Load Challenge
Supplies: index cards, masking tape, paper cups, and 20 metal washers. Prompt: design the lightest span holding maximum weight.

Station B (15 min): Unplugged Binary Bracelet Coding
Map initials into 5-bit binary patterns using two bead colors and verify parity with a partner.

Wrap-Up Circle (15 min): Celebration & Curiosity Question
Each family shares one unexpected discovery and picks a next skill to explore together.`,
  },
];

const STORAGE_RESOURCES_KEY = 'ttg_preview_resources';
const STORAGE_SAVED_RESOURCES_KEY = 'ttg_preview_saved_resources';

function readPreviewResources(): ResourceItem[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_RESOURCES_KEY);
    if (!raw) return PREVIEW_RESOURCES;
    return JSON.parse(raw) as ResourceItem[];
  } catch {
    return PREVIEW_RESOURCES;
  }
}

function writePreviewResources(items: ResourceItem[]): void {
  try {
    sessionStorage.setItem(STORAGE_RESOURCES_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage issues
  }
}

function readPreviewSavedIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(STORAGE_SAVED_RESOURCES_KEY);
    if (!raw) {
      return new Set(
        PREVIEW_RESOURCES.filter((r) => r.viewerHasSaved).map((r) => r.id),
      );
    }
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function writePreviewSavedIds(ids: Set<string>): void {
  try {
    sessionStorage.setItem(STORAGE_SAVED_RESOURCES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage issues
  }
}

export async function fetchResources(viewerId?: string | null): Promise<ResourceItem[]> {
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const savedLocal = readPreviewSavedIds();
    return readPreviewResources().map((item) => ({
      ...item,
      viewerHasSaved: savedLocal.has(item.id),
    }));
  }

  const { data, error } = await client
    .from('resources')
    .select('*, author:profiles(display_name, username)')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  if (!data || data.length === 0) {
    return [];
  }

  const savedSet = new Set<string>();
  if (viewerId) {
    const { data: savedRows, error: savedErr } = await client
      .from('saved_items')
      .select('item_id')
      .eq('user_id', viewerId)
      .eq('item_type', 'resource');
    if (savedErr) {
      throw savedErr;
    }
    for (const row of savedRows ?? []) {
      savedSet.add(String(row.item_id));
    }
  }

  return data.map((row) => {
    const authorObj = row.author as
      | { display_name?: string; username?: string }
      | null
      | undefined;
    const category = (String(row.category ?? 'stem') as ResourceCategory) || 'stem';
    const format = (String(row.format ?? 'guide') as ResourceFormat) || 'guide';
    return {
      id: String(row.id),
      authorId: row.author_id ? String(row.author_id) : null,
      authorName:
        String(row.author_label ?? '').trim() ||
        authorObj?.display_name ||
        authorObj?.username ||
        'TechTotsGen Mentor',
      title: String(row.title),
      summary: String(row.summary ?? ''),
      category,
      categoryLabel: categoryLabelOf(category),
      format,
      formatDetail: String(row.format_detail ?? '').trim() || format.toUpperCase(),
      fileUrl: sanitizeMediaUrl(row.file_url ? String(row.file_url) : null),
      ageGroup: String(row.age_group ?? 'All ages'),
      contentMarkdown:
        String(row.content_markdown ?? '').trim() ||
        String(row.summary ?? ''),
      viewerHasSaved: savedSet.has(String(row.id)),
      createdAt: String(row.created_at),
    };
  });
}

export async function toggleSaveResource(
  viewerId: string | null | undefined,
  resourceId: string,
): Promise<boolean> {
  const isPreview = resourceId.startsWith('preview-');
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const savedLocal = readPreviewSavedIds();
    const nextSaved = !savedLocal.has(resourceId);
    if (nextSaved) {
      savedLocal.add(resourceId);
    } else {
      savedLocal.delete(resourceId);
    }
    writePreviewSavedIds(savedLocal);
    return nextSaved;
  }

  if (!viewerId) {
    throw new Error('Please sign in to save learning resources.');
  }
  if (isPreview) {
    throw new Error('Preview resources cannot be saved in live mode.');
  }

  const { data: existing, error: existingErr } = await client
    .from('saved_items')
    .select('id')
    .eq('user_id', viewerId)
    .eq('item_type', 'resource')
    .eq('item_id', resourceId)
    .maybeSingle();

  if (existingErr) {
    throw new Error(existingErr.message);
  }

  if (existing?.id) {
    const { error } = await client
      .from('saved_items')
      .delete()
      .eq('id', existing.id)
      .eq('user_id', viewerId);
    if (error) throw new Error(error.message);
    return false;
  }

  const { error } = await client.from('saved_items').insert({
    user_id: viewerId,
    item_type: 'resource',
    item_id: resourceId,
  });
  if (error) throw new Error(error.message);
  return true;
}

export async function uploadResourceFile(
  userId: string,
  file: File,
): Promise<string | null> {
  const maxBytes = 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Resource files must be 15 MB or smaller.');
  }

  const client = supabase;
  if (!isSupabaseConfigured || !client) {
    return null;
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}-${safeName}`;
  const { error } = await client.storage
    .from('resource-files')
    .upload(path, file, { upsert: false });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = client.storage.from('resource-files').getPublicUrl(path);
  return sanitizeMediaUrl(data.publicUrl);
}

export async function createResource(
  viewerId: string | null | undefined,
  authorName: string,
  input: z.input<typeof createResourceSchema>,
  fileUrl: string | null = null,
): Promise<ResourceItem> {
  const parsed = createResourceSchema.parse(input);
  const client = supabase;

  if (!isSupabaseConfigured || !client) {
    const created: ResourceItem = {
      id: `preview-res-${Date.now()}`,
      authorId: viewerId ?? 'preview-self',
      authorName: authorName || 'TechTotsGen Builder',
      title: parsed.title,
      summary: parsed.summary,
      category: parsed.category,
      categoryLabel: categoryLabelOf(parsed.category),
      format: parsed.format,
      formatDetail: parsed.formatDetail || parsed.format.toUpperCase(),
      fileUrl: sanitizeMediaUrl(fileUrl),
      ageGroup: parsed.ageGroup,
      contentMarkdown: parsed.contentMarkdown,
      viewerHasSaved: false,
      createdAt: new Date().toISOString(),
    };
    const existing = readPreviewResources();
    writePreviewResources([created, ...existing]);
    return created;
  }

  if (!viewerId) {
    throw new Error('Please sign in to publish a learning resource.');
  }

  const { data, error } = await client
    .from('resources')
    .insert({
      author_id: viewerId,
      author_label: authorName,
      title: parsed.title,
      summary: parsed.summary,
      category: parsed.category,
      format: parsed.format,
      format_detail: parsed.formatDetail || parsed.format.toUpperCase(),
      file_url: sanitizeMediaUrl(fileUrl),
      age_group: parsed.ageGroup,
      content_markdown: parsed.contentMarkdown,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Could not publish learning resource.');
  }

  return {
    id: String(data.id),
    authorId: viewerId,
    authorName: authorName || 'TechTotsGen Mentor',
    title: String(data.title),
    summary: String(data.summary ?? ''),
    category: parsed.category,
    categoryLabel: categoryLabelOf(parsed.category),
    format: parsed.format,
    formatDetail: String(data.format_detail ?? parsed.format.toUpperCase()),
    fileUrl: sanitizeMediaUrl(data.file_url ? String(data.file_url) : null),
    ageGroup: String(data.age_group ?? parsed.ageGroup),
    contentMarkdown: String(data.content_markdown ?? parsed.contentMarkdown),
    viewerHasSaved: false,
    createdAt: String(data.created_at),
  };
}
