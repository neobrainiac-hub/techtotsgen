import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../../components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingSkeleton,
  MaterialIcon,
  Modal,
} from '../../../components/ui';
import { useAuth } from '../../../contexts/AuthContext';
import {
  createResource,
  fetchResources,
  RESOURCE_CATEGORIES,
  toggleSaveResource,
  uploadResourceFile,
} from '../../../services/resourcesService';
import type {
  ResourceCategory,
  ResourceFormat,
  ResourceItem,
} from '../../../types/domain';

function actionLabelForFormat(format: ResourceFormat, category: ResourceCategory): string {
  if (category === 'faith') return 'Read curriculum';
  switch (format) {
    case 'deck':
      return 'Use template';
    case 'kit':
      return 'View kit';
    default:
      return 'Open guide';
  }
}

export function ResourcesHubPage() {
  const { user, profile } = useAuth();
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<'all' | ResourceCategory | 'saved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedResource, setSelectedResource] = useState<ResourceItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create resource form state
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('stem');
  const [format, setFormat] = useState<ResourceFormat>('guide');
  const [ageGroup, setAgeGroup] = useState('Ages 10–18');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg(null);
    fetchResources(user?.id)
      .then((items) => {
        if (!active) return;
        setResources(items);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load learning resources.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((item) => {
      if (activeCategory === 'saved' && !item.viewerHasSaved) {
        return false;
      }
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'saved' &&
        item.category !== activeCategory
      ) {
        return false;
      }
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeCategory, resources, searchQuery]);

  const handleToggleSave = async (item: ResourceItem) => {
    setErrorMsg(null);
    try {
      const nextSaved = await toggleSaveResource(user?.id, item.id);
      setResources((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, viewerHasSaved: nextSaved } : r)),
      );
      setSelectedResource((prev) =>
        prev && prev.id === item.id ? { ...prev, viewerHasSaved: nextSaved } : prev,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update saved resource.');
    }
  };

  const handlePublishResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      let uploadedUrl: string | null = null;
      if (attachmentFile && user?.id) {
        uploadedUrl = await uploadResourceFile(user.id, attachmentFile);
      }
      const authorLabel =
        profile?.displayName || profile?.username || user?.email?.split('@')[0] || 'Mentor';
      const created = await createResource(
        user?.id,
        authorLabel,
        {
          title,
          summary,
          category,
          format,
          formatDetail:
            attachmentFile !== null
              ? `${format.toUpperCase()} · ${(attachmentFile.size / (1024 * 1024)).toFixed(1)} MB`
              : `${format.toUpperCase()} Guide`,
          ageGroup,
          contentMarkdown,
        },
        uploadedUrl,
      );
      setResources((prev) => [created, ...prev]);
      setShowCreateModal(false);
      setTitle('');
      setSummary('');
      setContentMarkdown('');
      setAttachmentFile(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish resource.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Resources"
      primaryAction={
        <div className="flex items-center gap-gutter-sm">
          <Link to="/explore/projects" className="hidden sm:inline-flex">
            <Button variant="secondary" size="sm">
              My Projects
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
          >
            <MaterialIcon name="add" size="sm" />
            <span className="hidden sm:inline">Share resource</span>
            <span className="sm:hidden">Share</span>
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg max-w-6xl">
        {/* Mobile quick link to Projects (moved out of header below sm) */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          <Link
            to="/explore/projects"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container shadow-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            <MaterialIcon name="folder_special" size="sm" />
            <span>My Projects</span>
          </Link>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar max-w-full sm:flex-wrap pb-1 sm:pb-0">
            {RESOURCE_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[38px] shrink-0 px-gutter-md py-1.5 rounded-lg font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-dark-on-primary-container shadow-xs'
                      : 'bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <MaterialIcon
              name="search"
              size="md"
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides & kits..."
              aria-label="Search resources"
              className="w-full min-h-[44px] md:min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-body text-base md:text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            />
          </div>
        </div>

        {errorMsg && <ErrorBanner title="Resources notice" message={errorMsg} />}

        {isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : filteredResources.length === 0 ? (
          <EmptyState
            icon="library_books"
            title="No resources match this filter"
            description={
              activeCategory === 'saved'
                ? 'Bookmark guides or starter kits from the catalog to build your personal study shelf.'
                : 'Try another category or publish a new guide for your learning community.'
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                }}
              >
                Show all resources
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {filteredResources.map((item, idx) => (
              <Card
                key={item.id}
                surface="low"
                className="flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="px-gutter-sm py-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                      {item.formatDetail}
                    </span>
                    <div className="flex items-center gap-gutter-xs">
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.categoryLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleSave(item)}
                        aria-label={item.viewerHasSaved ? 'Remove from saved' : 'Save resource'}
                        className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
                      >
                        <MaterialIcon
                          name={item.viewerHasSaved ? 'bookmark' : 'bookmark_border'}
                          size="md"
                          className={
                            item.viewerHasSaved
                              ? 'text-light-primary dark:text-dark-primary'
                              : ''
                          }
                        />
                      </button>
                    </div>
                  </div>

                  <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                    {item.title}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      By {item.authorName}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.ageGroup}
                    </span>
                  </div>

                  <Button
                    variant={idx === 0 ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setSelectedResource(item)}
                  >
                    {actionLabelForFormat(item.format, item.category)}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Guide Reader Modal */}
      <Modal
        open={selectedResource !== null}
        onClose={() => setSelectedResource(null)}
        title={selectedResource?.title ?? 'Learning Guide'}
        maxWidthClass="max-w-2xl"
      >
        {selectedResource && (
          <div className="flex flex-col gap-gutter-md max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <Badge variant="neutral">{selectedResource.categoryLabel}</Badge>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedResource.formatDetail}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedResource.ageGroup}
                </span>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleToggleSave(selectedResource)}
              >
                <MaterialIcon
                  name={selectedResource.viewerHasSaved ? 'bookmark' : 'bookmark_border'}
                  size="sm"
                />
                <span>{selectedResource.viewerHasSaved ? 'Saved' : 'Save to shelf'}</span>
              </Button>
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {selectedResource.summary}
            </p>

            <div className="p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant whitespace-pre-line font-body text-body-md text-light-on-surface dark:text-dark-on-surface leading-relaxed">
              {selectedResource.contentMarkdown}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Prepared by {selectedResource.authorName}
              </span>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {selectedResource.fileUrl && (
                  <a
                    href={selectedResource.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="primary">
                      <MaterialIcon name="download" size="sm" />
                      <span>Download attachment</span>
                    </Button>
                  </a>
                )}
                {selectedResource.category === 'faith' && (
                  <Link to="/learning/reading/plans" onClick={() => setSelectedResource(null)}>
                    <Button variant="secondary">
                      <MaterialIcon name="menu_book" size="sm" />
                      <span>Open Bible Plans</span>
                    </Button>
                  </Link>
                )}
                {selectedResource.category === 'kits' && (
                  <Link to="/explore/projects" onClick={() => setSelectedResource(null)}>
                    <Button variant="secondary">
                      <MaterialIcon name="folder_shared" size="sm" />
                      <span>Open Projects</span>
                    </Button>
                  </Link>
                )}
                <Button variant="ghost" onClick={() => setSelectedResource(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Share Resource Modal */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Share Learning Resource"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handlePublishResource} className="flex flex-col gap-gutter-md">
          <Input
            label="Resource title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Ultrasonic Sensor Calibration Guide"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-sm py-2 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-body text-base md:text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
              >
                <option value="stem">STEM Guides</option>
                <option value="kits">Starter Kits</option>
                <option value="faith">Faith &amp; Ethics</option>
                <option value="educator">Educator Packs</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Format
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ResourceFormat)}
                className="w-full min-w-0 min-h-[44px] md:min-h-[40px] px-gutter-sm py-2 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-body text-base md:text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
              >
                <option value="guide">Guide</option>
                <option value="pdf">PDF</option>
                <option value="kit">Kit</option>
                <option value="deck">Deck</option>
              </select>
            </label>

            <Input
              label="Audience / Age"
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              placeholder="Ages 10–18"
            />
          </div>

          <Input
            label="Short summary"
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what learners will build or explore..."
          />

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Guide content &amp; steps
            </span>
            <textarea
              required
              rows={5}
              value={contentMarkdown}
              onChange={(e) => setContentMarkdown(e.target.value)}
              placeholder="1. Materials checklist&#10;2. Build & safety check&#10;3. Reflection prompt..."
              className="w-full min-w-0 p-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-xs font-body text-base md:text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Optional downloadable file (PDF, Markdown, Zip up to 15 MB)
            </span>
            <input
              type="file"
              accept=".pdf,.md,.txt,.zip,.csv"
              onChange={(e) => setAttachmentFile(e.target.files?.[0] ?? null)}
              className="w-full max-w-full file:mr-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Publishing...' : 'Publish resource'}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
